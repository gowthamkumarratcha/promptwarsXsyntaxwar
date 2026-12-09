import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import type { z } from "zod";

type ClientMode = "gemini" | "vertex";
export type ThinkingLevelOption = "minimal" | "low" | "medium" | "high";

const PRIMARY_MODEL_DEFAULT = "gemini-3.5-flash-lite";
const MODEL_ROTATION_LIST = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.6-flash",
  "gemini-4-hydrogen",
  "gemini-3.8-flash",
] as const;

const DAILY_QUOTA_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes
const PER_MINUTE_QUOTA_COOLDOWN_MS = 15 * 1000; // 15 seconds
const NOT_FOUND_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes
const PER_MINUTE_RETRY_WAIT_MS = 1500;

/**
 * Tracks exhausted models for the primary key: modelName -> resumeTimestamp (epoch ms).
 */
const exhaustedModels = new Map<string, number>();

/**
 * Tracks exhausted models for backup keys: `${keyIndex}:${modelName}` -> resumeTimestamp (epoch ms).
 */
const backupExhaustedModels = new Map<string, number>();

/**
 * Caches models that reject thinkingConfig so subsequent stages skip the extra round-trip.
 */
const modelsWithoutThinking = new Set<string>();

let cachedMode: { apiKey: string; mode: ClientMode } | null = null;
let cachedModel: string | null = null;

export interface GenerateStructuredOptions<T> {
  systemPrompt: string;
  userPrompt: string;
  schema: z.ZodType<T>;
  temperature?: number;
  thinkingLevel?: ThinkingLevelOption;
  label?: string;
}

function parseApiKeys(): string[] {
  const keys: string[] = [];
  const multi = process.env.GEMINI_API_KEYS?.trim();
  if (multi) {
    for (const part of multi.split(",")) {
      const trimmed = part.trim();
      if (trimmed) keys.push(trimmed);
    }
  }

  const single = process.env.GEMINI_API_KEY?.trim();
  if (single) {
    keys.push(single);
  }

  return Array.from(new Set(keys));
}

/**
 * Returns true if at least one Gemini API key is configured in GEMINI_API_KEYS or GEMINI_API_KEY.
 */
export function isGeminiConfigured(): boolean {
  return parseApiKeys().length > 0;
}

function getRotationModels(): string[] {
  const envModel = process.env.GEMINI_MODEL?.trim();
  const ordered = envModel
    ? [envModel, ...MODEL_ROTATION_LIST]
    : [...MODEL_ROTATION_LIST];
  return Array.from(new Set(ordered));
}

function isModelExhausted(keyIndex: number, model: string): boolean {
  const now = Date.now();
  if (keyIndex === 0) {
    const until = exhaustedModels.get(model);
    if (until === undefined) return false;
    if (now >= until) {
      exhaustedModels.delete(model);
      return false;
    }
    return true;
  }

  const mapKey = `${keyIndex}:${model}`;
  const until = backupExhaustedModels.get(mapKey);
  if (until === undefined) return false;
  if (now >= until) {
    backupExhaustedModels.delete(mapKey);
    return false;
  }
  return true;
}

function markModelExhausted(
  keyIndex: number,
  model: string,
  cooldownMs: number
): void {
  const until = Date.now() + cooldownMs;
  if (keyIndex === 0) {
    exhaustedModels.set(model, until);
  } else {
    backupExhaustedModels.set(`${keyIndex}:${model}`, until);
  }
  if (cachedModel === model) {
    cachedModel = null;
  }
}

/**
 * Returns the currently active or prioritized default Gemini model name.
 */
export function getConfiguredModelName(): string {
  if (cachedModel && !isModelExhausted(0, cachedModel)) {
    return cachedModel;
  }
  const envModel = process.env.GEMINI_MODEL?.trim();
  if (envModel && !isModelExhausted(0, envModel)) {
    return envModel;
  }
  const healthy = getRotationModels().find((m) => !isModelExhausted(0, m));
  return healthy || envModel || PRIMARY_MODEL_DEFAULT;
}

function getApiKeysOrThrow(): string[] {
  const keys = parseApiKeys();
  if (keys.length === 0) {
    throw new Error(
      "GEMINI_API_KEY (or GEMINI_API_KEYS) is missing. Set it in .env.local before running the pipeline."
    );
  }
  return keys;
}

function getErrorStatus(err: unknown): number | undefined {
  if (typeof err === "object" && err !== null && "status" in err) {
    const status = (err as { status?: unknown }).status;
    if (typeof status === "number") return status;
  }
  return undefined;
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  try {
    return JSON.stringify(err);
  } catch {
    return "Unknown Gemini error";
  }
}

function isAuthModeFallbackError(err: unknown): boolean {
  const status = getErrorStatus(err);
  if (status === 401 || status === 403) return true;
  const msg = getErrorMessage(err).toUpperCase();
  return (
    msg.includes("ACCESS_TOKEN_TYPE_UNSUPPORTED") ||
    msg.includes("UNAUTHENTICATED") ||
    msg.includes("PERMISSION_DENIED") ||
    msg.includes("API_KEY_INVALID") ||
    msg.includes("CREDENTIALS") ||
    msg.includes("401") ||
    msg.includes("403")
  );
}

function isModelNotFoundError(err: unknown): boolean {
  const status = getErrorStatus(err);
  if (status === 404) return true;
  const msg = getErrorMessage(err).toUpperCase();
  return (
    msg.includes("404") ||
    msg.includes("NOT_FOUND") ||
    msg.includes("NOT FOUND") ||
    msg.includes("IS NOT SUPPORTED FOR GENERATECONTENT")
  );
}

function isRateLimitError(err: unknown): boolean {
  const status = getErrorStatus(err);
  if (status === 429) return true;
  const msg = getErrorMessage(err).toUpperCase();
  return (
    msg.includes("429") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("TOO MANY REQUESTS") ||
    msg.includes("QUOTA")
  );
}

function parseRetryDelaySeconds(message: string): number | null {
  const retryDelayMatch =
    /retryDelay["']?\s*[:=]\s*["']?(\d+(?:\.\d+)?)s/i.exec(message) ||
    /retry in\s+(\d+(?:\.\d+)?)s/i.exec(message);
  if (retryDelayMatch && retryDelayMatch[1]) {
    const parsed = Number(retryDelayMatch[1]);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function isDailyQuotaError(err: unknown): boolean {
  const msg = getErrorMessage(err);
  const upper = msg.toUpperCase();
  if (
    upper.includes("REQUESTSPERDAY") ||
    upper.includes("REQUESTS_PER_DAY") ||
    upper.includes("PER_DAY") ||
    upper.includes("PERDAY") ||
    upper.includes("DAILY")
  ) {
    return true;
  }
  const delaySec = parseRetryDelaySeconds(msg);
  return delaySec !== null && delaySec > 60;
}

function isUnavailableError(err: unknown): boolean {
  const status = getErrorStatus(err);
  if (status === 503 || status === 502 || status === 504) return true;
  const msg = getErrorMessage(err).toUpperCase();
  return (
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("OVERLOADED")
  );
}

function isThinkingConfigError(err: unknown): boolean {
  const msg = getErrorMessage(err).toUpperCase();
  const mentionsThinking =
    msg.includes("THINKINGCONFIG") ||
    msg.includes("THINKING_CONFIG") ||
    msg.includes("THINKINGLEVEL") ||
    msg.includes("THINKING_LEVEL") ||
    msg.includes("THINKING");
  if (!mentionsThinking) return false;
  const status = getErrorStatus(err);
  return (
    status === 400 ||
    msg.includes("INVALID") ||
    msg.includes("UNSUPPORTED") ||
    msg.includes("NOT SUPPORTED") ||
    msg.includes("UNKNOWN NAME")
  );
}

function toSdkThinkingLevel(level: ThinkingLevelOption): ThinkingLevel {
  switch (level) {
    case "minimal":
      return ThinkingLevel.MINIMAL;
    case "low":
      return ThinkingLevel.LOW;
    case "medium":
      return ThinkingLevel.MEDIUM;
    case "high":
      return ThinkingLevel.HIGH;
  }
}

function getThinkingCandidates(
  model: string,
  requested: ThinkingLevelOption
): Array<ThinkingLevel | undefined> {
  if (modelsWithoutThinking.has(model)) {
    return [undefined];
  }
  if (requested === "minimal") {
    return [ThinkingLevel.MINIMAL, ThinkingLevel.LOW, undefined];
  }
  return [toSdkThinkingLevel(requested), undefined];
}

function createClient(apiKey: string, mode: ClientMode): GoogleGenAI {
  return mode === "vertex"
    ? new GoogleGenAI({ vertexai: true, apiKey })
    : new GoogleGenAI({ apiKey });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callWithModeAndModelFallback(params: {
  systemPrompt: string;
  userPrompt: string;
  temperature: number;
  thinkingLevel: ThinkingLevelOption;
}): Promise<string> {
  const apiKeys = getApiKeysOrThrow();
  const rotationModels = getRotationModels();
  let lastError: unknown;

  for (let keyIndex = 0; keyIndex < apiKeys.length; keyIndex++) {
    const apiKey = apiKeys[keyIndex];

    const preferredMode: ClientMode =
      cachedMode && cachedMode.apiKey === apiKey ? cachedMode.mode : "gemini";
    const alternateMode: ClientMode =
      preferredMode === "gemini" ? "vertex" : "gemini";

    const modesToTry: ClientMode[] =
      cachedMode && cachedMode.apiKey === apiKey
        ? [preferredMode]
        : [preferredMode, alternateMode];

    // Order models: cached healthy model first, then prioritized rotation list
    const orderedModels =
      cachedModel && rotationModels.includes(cachedModel)
        ? [cachedModel, ...rotationModels.filter((m) => m !== cachedModel)]
        : rotationModels;

    const availableModels = orderedModels.filter(
      (model) => !isModelExhausted(keyIndex, model)
    );
    const modelsToTry =
      availableModels.length > 0 ? availableModels : orderedModels;

    for (const mode of modesToTry) {
      const ai = createClient(apiKey, mode);
      let keyInvalidForAllModels = false;

      for (let i = 0; i < modelsToTry.length; i++) {
        const model = modelsToTry[i];
        const thinkingCandidates = getThinkingCandidates(
          model,
          params.thinkingLevel
        );
        let failoverToNextModel = false;
        let authFallbackNeeded = false;

        for (let t = 0; t < thinkingCandidates.length; t++) {
          const sdkThinkingLevel = thinkingCandidates[t];
          try {
            const response = await ai.models.generateContent({
              model,
              contents: params.userPrompt,
              config: {
                systemInstruction: params.systemPrompt,
                temperature: params.temperature,
                responseMimeType: "application/json",
                ...(sdkThinkingLevel
                  ? { thinkingConfig: { thinkingLevel: sdkThinkingLevel } }
                  : {}),
              },
            });

            const text = response.text;
            if (!text || !text.trim()) {
              throw new Error(
                `Empty response returned by Gemini model ${model}.`
              );
            }

            cachedMode = { apiKey, mode };
            cachedModel = model;
            return text;
          } catch (err) {
            lastError = err;

            if (isThinkingConfigError(err)) {
              cachedMode = { apiKey, mode };
              if (t < thinkingCandidates.length - 1) {
                if (thinkingCandidates[t + 1] === undefined) {
                  modelsWithoutThinking.add(model);
                }
                continue;
              }
              modelsWithoutThinking.add(model);
            }

            if (isRateLimitError(err)) {
              cachedMode = { apiKey, mode };
              if (isDailyQuotaError(err)) {
                markModelExhausted(keyIndex, model, DAILY_QUOTA_COOLDOWN_MS);
              } else {
                markModelExhausted(keyIndex, model, PER_MINUTE_QUOTA_COOLDOWN_MS);
                if (
                  i === modelsToTry.length - 1 &&
                  keyIndex === apiKeys.length - 1
                ) {
                  await sleep(PER_MINUTE_RETRY_WAIT_MS);
                }
              }
              failoverToNextModel = true;
              break;
            }

            if (isModelNotFoundError(err)) {
              cachedMode = { apiKey, mode };
              markModelExhausted(keyIndex, model, NOT_FOUND_COOLDOWN_MS);
              failoverToNextModel = true;
              break;
            }

            if (isUnavailableError(err)) {
              cachedMode = { apiKey, mode };
              failoverToNextModel = true;
              break;
            }

            if (isAuthModeFallbackError(err)) {
              if (mode !== modesToTry[modesToTry.length - 1]) {
                authFallbackNeeded = true;
                break;
              }
              if (keyIndex < apiKeys.length - 1) {
                keyInvalidForAllModels = true;
                break;
              }
              throw err;
            }

            if (keyIndex < apiKeys.length - 1) {
              keyInvalidForAllModels = true;
              break;
            }
            throw err;
          }
        }

        if (authFallbackNeeded || keyInvalidForAllModels) {
          break;
        }
        if (failoverToNextModel) {
          continue;
        }
      }

      // If this mode successfully authenticated (cachedMode set to this mode),
      // don't retry the alternate auth mode on the same exhausted key.
      if (
        keyInvalidForAllModels ||
        (cachedMode?.apiKey === apiKey && cachedMode.mode === mode)
      ) {
        break;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(getErrorMessage(lastError));
}

/**
 * Extracts raw JSON from a model response, stripping markdown code fences if present.
 */
export function extractJsonText(raw: string): string {
  let cleaned = raw.trim();

  // Strip leading/trailing markdown code fences if present
  const fenceMatch = cleaned.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch && fenceMatch[1]) {
    cleaned = fenceMatch[1].trim();
  } else {
    cleaned = cleaned
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
  }

  // Fast path: directly parseable
  try {
    JSON.parse(cleaned);
    return cleaned;
  } catch {
    // Fallback: slice outermost JSON object or array
    const firstObj = cleaned.indexOf("{");
    const lastObj = cleaned.lastIndexOf("}");
    if (firstObj !== -1 && lastObj > firstObj) {
      return cleaned.slice(firstObj, lastObj + 1);
    }

    const firstArr = cleaned.indexOf("[");
    const lastArr = cleaned.lastIndexOf("]");
    if (firstArr !== -1 && lastArr > firstArr) {
      return cleaned.slice(firstArr, lastArr + 1);
    }
  }

  return cleaned;
}

function formatZodError(err: z.ZodError): string {
  return err.issues
    .slice(0, 12)
    .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("; ");
}

/**
 * Calls Gemini with structured JSON output, automatic model/quota failover,
 * single-retry JSON/Zod repair, and strict Zod schema validation.
 */
export async function generateStructuredJson<T>(
  options: GenerateStructuredOptions<T>
): Promise<T> {
  const temperature = options.temperature ?? 0.25;
  const thinkingLevel = options.thinkingLevel ?? "minimal";
  const label = options.label ?? "Gemini Agent";

  const rawText = await callWithModeAndModelFallback({
    systemPrompt: options.systemPrompt,
    userPrompt: options.userPrompt,
    temperature,
    thinkingLevel,
  });

  const firstAttempt = parseAndValidate(rawText, options.schema);
  if (firstAttempt.ok) {
    return firstAttempt.data;
  }

  // Retry once with an explicit repair instruction
  const repairPrompt = [
    `Your previous output for "${label}" failed JSON/schema validation.`,
    `Validation error: ${firstAttempt.error}`,
    "",
    "Original prompt context:",
    options.userPrompt,
    "",
    "Invalid previous JSON output to repair:",
    rawText,
    "",
    "Return ONLY valid, repaired JSON matching the exact schema. Do not wrap in markdown fences.",
  ].join("\n");

  const repairedText = await callWithModeAndModelFallback({
    systemPrompt: options.systemPrompt,
    userPrompt: repairPrompt,
    temperature: Math.min(temperature, 0.2),
    thinkingLevel: "minimal",
  });

  const secondAttempt = parseAndValidate(repairedText, options.schema);
  if (secondAttempt.ok) {
    return secondAttempt.data;
  }

  throw new Error(
    `${label} produced invalid structured JSON after retry: ${secondAttempt.error}`
  );
}

function parseAndValidate<T>(
  rawText: string,
  schema: z.ZodType<T>
): { ok: true; data: T } | { ok: false; error: string } {
  const jsonText = extractJsonText(rawText);
  let parsed: unknown;

  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    return {
      ok: false,
      error: `Invalid JSON syntax (${getErrorMessage(err)})`,
    };
  }

  const result = schema.safeParse(parsed);
  if (!result.success) {
    return {
      ok: false,
      error: formatZodError(result.error),
    };
  }

  return { ok: true, data: result.data };
}
