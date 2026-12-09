import { NextResponse } from "next/server";
import {
  computePlanMetrics,
  computeReadinessScore,
  getTodayIsoDate,
  runDeterministicAudit,
} from "@/lib/auditor";
import { generateStructuredJson } from "@/lib/gemini";
import {
  buildDevilsAdvocatePrompt,
  buildMastermindPrompt,
  buildWorkhorseV1Prompt,
  buildWorkhorseV2Prompt,
  DEVILS_ADVOCATE_SYSTEM_PROMPT,
  MASTERMIND_SYSTEM_PROMPT,
  WORKHORSE_V1_SYSTEM_PROMPT,
  WORKHORSE_V2_SYSTEM_PROMPT,
} from "@/lib/prompts";
import {
  type AuditIssue,
  type DevilsAdvocateReport,
  DevilsAdvocateAiOutputSchema,
  type EventInput,
  EventInputSchema,
  EventPlanSchema,
  MastermindBriefSchema,
  type PipelineSSEEvent,
  type PipelineStage,
  WorkhorseRevisionSchema,
  type WorkhorseRevision,
} from "@/lib/types";

export const maxDuration = 180;

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function applyDeterministicBudgetSafeguard(
  input: EventInput,
  revision: WorkhorseRevision
): boolean {
  const currentTotal = roundMoney(
    revision.plan.budget.reduce((sum, item) => sum + item.amount, 0)
  );
  if (currentTotal <= input.budget) {
    return false;
  }

  const contingencySum = roundMoney(
    revision.plan.budget
      .filter((item) => item.priority === "contingency")
      .reduce((sum, item) => sum + item.amount, 0)
  );
  const nonContingencySum = roundMoney(currentTotal - contingencySum);

  if (nonContingencySum > 0 && contingencySum < input.budget) {
    const targetNonContingency = input.budget - contingencySum;
    const ratio = targetNonContingency / nonContingencySum;

    revision.plan.budget = revision.plan.budget.map((item) => {
      if (item.priority === "contingency") return item;
      return {
        ...item,
        amount: Math.floor(item.amount * ratio * 100) / 100,
      };
    });
  } else {
    const ratio = input.budget / currentTotal;
    revision.plan.budget = revision.plan.budget.map((item) => ({
      ...item,
      amount: Math.floor(item.amount * ratio * 100) / 100,
    }));
  }

  // Final sub-cent safety trim on the largest item if floating rounding still exceeds budget
  let adjustedTotal = roundMoney(
    revision.plan.budget.reduce((sum, item) => sum + item.amount, 0)
  );
  if (adjustedTotal > input.budget && revision.plan.budget.length > 0) {
    const excess = roundMoney(adjustedTotal - input.budget);
    let maxIdx = 0;
    for (let i = 1; i < revision.plan.budget.length; i++) {
      if (revision.plan.budget[i].amount > revision.plan.budget[maxIdx].amount) {
        maxIdx = i;
      }
    }
    revision.plan.budget[maxIdx] = {
      ...revision.plan.budget[maxIdx],
      amount: Math.max(
        0,
        roundMoney(revision.plan.budget[maxIdx].amount - excess)
      ),
    };
    adjustedTotal = roundMoney(
      revision.plan.budget.reduce((sum, item) => sum + item.amount, 0)
    );
  }

  revision.changesMade.push({
    issueId: "DET-SAFEGUARD-CLAMP",
    domain: "budget",
    before: `Total budget ${currentTotal} ${input.currency} exceeded ceiling ${input.budget} ${input.currency}`,
    after: `Total budget clamped to ${adjustedTotal} ${input.currency} (<= ${input.budget} ${input.currency})`,
    actionTaken:
      "Applied deterministic budget ceiling safeguard scaling flexible line items proportionally so final total strictly obeys budget ceiling.",
  });

  return true;
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const parsedInput = EventInputSchema.safeParse(rawBody);
  if (!parsedInput.success) {
    return NextResponse.json(
      {
        error: "Invalid EventInput payload.",
        details: parsedInput.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }

  const input = parsedInput.data;
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const pipelineStart = Date.now();
      let currentStage: PipelineStage = "mastermind";

      const emit = (event: PipelineSSEEvent) => {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
        );
      };

      try {
        const todayIso = getTodayIsoDate();

        // Stage 1: Mastermind
        currentStage = "mastermind";
        const s1Start = Date.now();
        emit({
          type: "stage_start",
          stage: "mastermind",
          label: "Mastermind is decomposing constraints & economics...",
          timestamp: new Date().toISOString(),
        });

        const brief = await generateStructuredJson({
          systemPrompt: MASTERMIND_SYSTEM_PROMPT,
          userPrompt: buildMastermindPrompt(input, todayIso),
          schema: MastermindBriefSchema,
          temperature: 0.25,
          thinkingLevel: "minimal",
          label: "Mastermind",
        });

        emit({
          type: "stage_complete",
          stage: "mastermind",
          data: brief,
          durationMs: Date.now() - s1Start,
          timestamp: new Date().toISOString(),
        });

        // Stage 2: Workhorse v1
        currentStage = "workhorse_v1";
        const s2Start = Date.now();
        emit({
          type: "stage_start",
          stage: "workhorse_v1",
          label: input.crisis
            ? "Workhorse v1 is adapting the plan for Crisis Mode..."
            : "Workhorse v1 is drafting schedule, budget, and checklist...",
          timestamp: new Date().toISOString(),
        });

        const v1Plan = await generateStructuredJson({
          systemPrompt: WORKHORSE_V1_SYSTEM_PROMPT,
          userPrompt: buildWorkhorseV1Prompt(input, brief, todayIso),
          schema: EventPlanSchema,
          temperature: 0.25,
          thinkingLevel: "minimal",
          label: "Workhorse v1",
        });

        const v1Metrics = computePlanMetrics(input, v1Plan);

        emit({
          type: "stage_complete",
          stage: "workhorse_v1",
          data: { plan: v1Plan, metrics: v1Metrics },
          durationMs: Date.now() - s2Start,
          timestamp: new Date().toISOString(),
        });

        // Stage 3: Devil's Advocate (Deterministic + AI Critic)
        currentStage = "devils_advocate";
        const s3Start = Date.now();
        emit({
          type: "stage_start",
          stage: "devils_advocate",
          label:
            "Devil's Advocate is running deterministic checks & risk audit...",
          timestamp: new Date().toISOString(),
        });

        const detAuditV1 = runDeterministicAudit(input, v1Plan, todayIso);
        const aiAudit = await generateStructuredJson({
          systemPrompt: DEVILS_ADVOCATE_SYSTEM_PROMPT,
          userPrompt: buildDevilsAdvocatePrompt(
            input,
            v1Plan,
            detAuditV1,
            todayIso
          ),
          schema: DevilsAdvocateAiOutputSchema,
          temperature: 0.35,
          thinkingLevel: "low",
          label: "Devil's Advocate",
        });

        const existingIds = new Set(detAuditV1.issues.map((i) => i.id));
        const aiIssues: AuditIssue[] = aiAudit.issues.map((issue, idx) => {
          const id = existingIds.has(issue.id)
            ? `AI-${idx + 1}-${issue.id}`
            : issue.id;
          existingIds.add(id);
          return {
            ...issue,
            id,
            source: "ai_critic",
          };
        });

        const mergedIssuesV1: AuditIssue[] = [...detAuditV1.issues, ...aiIssues];
        const v1Readiness = computeReadinessScore(mergedIssuesV1);
        const auditV1: DevilsAdvocateReport = {
          passed:
            detAuditV1.hardChecks.every((c) => c.passed) &&
            !mergedIssuesV1.some((i) => i.severity === "critical"),
          verdict: aiAudit.verdict,
          readinessScore: v1Readiness,
          hardChecks: detAuditV1.hardChecks,
          issues: mergedIssuesV1,
        };

        emit({
          type: "stage_complete",
          stage: "devils_advocate",
          data: auditV1,
          durationMs: Date.now() - s3Start,
          timestamp: new Date().toISOString(),
        });

        // Stage 4: Workhorse v2
        currentStage = "workhorse_v2";
        const s4Start = Date.now();
        emit({
          type: "stage_start",
          stage: "workhorse_v2",
          label: "Workhorse v2 is patching every audit defect...",
          timestamp: new Date().toISOString(),
        });

        const v2Revision = await generateStructuredJson({
          systemPrompt: WORKHORSE_V2_SYSTEM_PROMPT,
          userPrompt: buildWorkhorseV2Prompt(
            input,
            brief,
            v1Plan,
            auditV1.issues,
            todayIso
          ),
          schema: WorkhorseRevisionSchema,
          temperature: 0.25,
          thinkingLevel: "minimal",
          label: "Workhorse v2",
        });

        let v2Metrics = computePlanMetrics(input, v2Revision.plan);

        emit({
          type: "stage_complete",
          stage: "workhorse_v2",
          data: { revision: v2Revision, metrics: v2Metrics },
          durationMs: Date.now() - s4Start,
          timestamp: new Date().toISOString(),
        });

        // Stage 5: Final Deterministic Verification Audit
        currentStage = "final_audit";
        const s5Start = Date.now();
        emit({
          type: "stage_start",
          stage: "final_audit",
          label: "Running final deterministic verification & readiness scoring...",
          timestamp: new Date().toISOString(),
        });

        let detAuditV2 = runDeterministicAudit(input, v2Revision.plan, todayIso);

        if (detAuditV2.totalBudget > input.budget) {
          const clamped = applyDeterministicBudgetSafeguard(input, v2Revision);
          if (clamped) {
            detAuditV2 = runDeterministicAudit(input, v2Revision.plan, todayIso);
            v2Metrics = computePlanMetrics(input, v2Revision.plan);
          }
        }

        const addressedIssueIds = new Set(
          v2Revision.changesMade.map((c) => c.issueId.trim().toLowerCase())
        );
        const unresolvedAiIssues = aiIssues.filter(
          (issue) => !addressedIssueIds.has(issue.id.trim().toLowerCase())
        );
        const resolvedAiCount = aiIssues.length - unresolvedAiIssues.length;

        let finalScore = detAuditV2.readinessScore;
        for (const missed of unresolvedAiIssues) {
          finalScore -= missed.severity === "critical" ? 6 : 2;
        }
        finalScore = Math.max(25, Math.min(100, Math.round(finalScore)));

        const allHardPassed = detAuditV2.hardChecks.every((c) => c.passed);
        const passedFinal =
          allHardPassed &&
          !detAuditV2.issues.some((i) => i.severity === "critical");

        const auditV2: DevilsAdvocateReport = {
          passed: passedFinal,
          verdict: passedFinal
            ? `Approved for execution: ${detAuditV2.hardChecks.filter((c) => c.passed).length}/${detAuditV2.hardChecks.length} hard checks passed, ${resolvedAiCount}/${aiIssues.length} Devil's Advocate tickets addressed (Readiness ${v1Readiness} -> ${finalScore}).`
            : `Partial pass: ${detAuditV2.issues.length} deterministic issue(s) remain, ${resolvedAiCount}/${aiIssues.length} AI tickets addressed (Readiness ${v1Readiness} -> ${finalScore}).`,
          readinessScore: finalScore,
          hardChecks: detAuditV2.hardChecks,
          issues: detAuditV2.issues,
        };

        emit({
          type: "stage_complete",
          stage: "final_audit",
          data: auditV2,
          durationMs: Date.now() - s5Start,
          timestamp: new Date().toISOString(),
        });

        emit({
          type: "pipeline_done",
          data: {
            input,
            brief,
            v1Plan,
            v1Metrics,
            auditV1,
            v2Revision,
            v2Metrics,
            auditV2,
          },
          totalDurationMs: Date.now() - pipelineStart,
          timestamp: new Date().toISOString(),
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Pipeline execution failed.";
        emit({
          type: "pipeline_error",
          stage: currentStage,
          error: message,
          timestamp: new Date().toISOString(),
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
