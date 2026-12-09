import type { EventInput, EventPlan, PipelineResult } from "./types";

export const HISTORY_STORAGE_KEY = "trioplan_history_v1";
export const MAX_HISTORY_ENTRIES = 5;

export interface PlanHistoryEntry {
  id: string;
  savedAt: string;
  input: EventInput;
  result: PipelineResult;
  crisisLabel?: string;
  editablePlan: EventPlan;
}

const EMPTY_HISTORY: PlanHistoryEntry[] = [];

const listeners = new Set<() => void>();
let lastRaw: string | null = null;
let lastSnapshot: PlanHistoryEntry[] = EMPTY_HISTORY;

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

function isValidHistoryEntry(value: unknown): value is PlanHistoryEntry {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<PlanHistoryEntry>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.savedAt === "string" &&
    typeof candidate.input === "object" &&
    candidate.input !== null &&
    typeof candidate.result === "object" &&
    candidate.result !== null &&
    typeof candidate.editablePlan === "object" &&
    candidate.editablePlan !== null &&
    Array.isArray(candidate.editablePlan.schedule) &&
    Array.isArray(candidate.editablePlan.budget) &&
    Array.isArray(candidate.editablePlan.checklist)
  );
}

function readFromStorage(): PlanHistoryEntry[] {
  if (typeof window === "undefined") {
    return EMPTY_HISTORY;
  }

  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (raw === lastRaw) {
      return lastSnapshot;
    }

    if (!raw) {
      lastRaw = raw;
      lastSnapshot = EMPTY_HISTORY;
      return EMPTY_HISTORY;
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      lastRaw = raw;
      lastSnapshot = EMPTY_HISTORY;
      return EMPTY_HISTORY;
    }

    const sanitized = parsed
      .filter(isValidHistoryEntry)
      .slice(0, MAX_HISTORY_ENTRIES);
    lastRaw = raw;
    lastSnapshot = sanitized;
    return sanitized;
  } catch {
    return EMPTY_HISTORY;
  }
}

function writeToStorage(entries: PlanHistoryEntry[]): void {
  if (typeof window === "undefined") return;

  const trimmed = entries.slice(0, MAX_HISTORY_ENTRIES);
  try {
    const serialized = JSON.stringify(trimmed);
    window.localStorage.setItem(HISTORY_STORAGE_KEY, serialized);
    lastRaw = serialized;
    lastSnapshot = trimmed;
  } catch {
    // Ignore storage quota / security errors gracefully
  }
  notifyListeners();
}

export function subscribeHistory(listener: () => void): () => void {
  listeners.add(listener);

  if (typeof window === "undefined") {
    return () => {
      listeners.delete(listener);
    };
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === HISTORY_STORAGE_KEY || event.key === null) {
      lastRaw = null;
      notifyListeners();
    }
  };

  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

export function getHistorySnapshot(): PlanHistoryEntry[] {
  return readFromStorage();
}

export function getServerHistorySnapshot(): PlanHistoryEntry[] {
  return EMPTY_HISTORY;
}

export function saveHistoryEntry(entry: PlanHistoryEntry): void {
  const existing = readFromStorage();
  const next = [entry, ...existing.filter((item) => item.id !== entry.id)].slice(
    0,
    MAX_HISTORY_ENTRIES
  );
  writeToStorage(next);
}

export function updateHistoryPlan(
  id: string,
  editablePlan: EventPlan
): void {
  const existing = readFromStorage();
  const idx = existing.findIndex((item) => item.id === id);
  if (idx === -1) return;

  const updated = existing.map((item) =>
    item.id === id ? { ...item, editablePlan } : item
  );
  writeToStorage(updated);
}

export function clearHistory(): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
  }
  lastRaw = null;
  lastSnapshot = EMPTY_HISTORY;
  notifyListeners();
}
