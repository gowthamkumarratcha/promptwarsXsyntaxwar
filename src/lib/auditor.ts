import type {
  AuditIssue,
  DeterministicAuditResult,
  EventInput,
  EventPlan,
  HardCheck,
  PlanMetrics,
} from "./types";

/**
 * Returns today's local date in ISO YYYY-MM-DD format.
 */
export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Parses a strict 24-hour "HH:MM" string into total minutes since midnight, or null if invalid.
 */
export function parseTimeToMinutes(timeStr: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeStr.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  return hours * 60 + mins;
}

function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

function safePercent(part: number, whole: number): number {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) {
    return 0;
  }
  return Math.round((part / whole) * 100);
}

/**
 * Computes a clamped [25, 100] readiness score by deducting 18 per critical issue and 6 per warning.
 */
export function computeReadinessScore(issues: AuditIssue[]): number {
  let score = 100;
  for (const issue of issues) {
    score -= issue.severity === "critical" ? 18 : 6;
  }
  return Math.max(25, Math.min(100, Math.round(score)));
}

/**
 * Summarizes schedule, budget, and checklist counts and totals for an EventPlan.
 */
export function computePlanMetrics(
  input: EventInput,
  plan: EventPlan
): PlanMetrics {
  const totalBudget = roundMoney(
    plan.budget.reduce((sum, item) => {
      const amt = Number(item.amount);
      return sum + (Number.isFinite(amt) && amt >= 0 ? amt : 0);
    }, 0)
  );
  const safeBudgetLimit =
    Number.isFinite(input.budget) && input.budget > 0 ? input.budget : 0;
  const budgetRemaining = roundMoney(safeBudgetLimit - totalBudget);

  return {
    scheduleCount: plan.schedule.length,
    budgetCount: plan.budget.length,
    checklistCount: plan.checklist.length,
    totalBudget,
    budgetRemaining,
  };
}

/**
 * Runs deterministic mathematical and structural checks against an EventPlan:
 * budget ceiling, >=80% utilization, >=5% contingency, 24h non-overlapping schedule,
 * checklist date sanity, and minimum completeness counts.
 */
export function runDeterministicAudit(
  input: EventInput,
  plan: EventPlan,
  todayIso: string = getTodayIsoDate()
): DeterministicAuditResult {
  const hardChecks: HardCheck[] = [];
  const issues: AuditIssue[] = [];

  const totalBudget = roundMoney(
    plan.budget.reduce((sum, item) => {
      const amt = Number(item.amount);
      return sum + (Number.isFinite(amt) && amt >= 0 ? amt : 0);
    }, 0)
  );
  const safeBudgetLimit =
    Number.isFinite(input.budget) && input.budget > 0 ? input.budget : 0;
  const budgetRemaining = roundMoney(safeBudgetLimit - totalBudget);

  // 1. Budget Ceiling Check
  if (totalBudget > safeBudgetLimit) {
    const overage = roundMoney(totalBudget - safeBudgetLimit);
    hardChecks.push({
      name: "Budget Ceiling",
      passed: false,
      detail: `Allocated ${totalBudget} ${input.currency} exceeds ceiling ${safeBudgetLimit} ${input.currency} by ${overage} ${input.currency}.`,
    });
    issues.push({
      id: "DET-BUD-CEILING",
      source: "deterministic",
      severity: "critical",
      domain: "budget",
      title: `Budget exceeds ceiling by ${overage} ${input.currency}`,
      detail: `Total itemized budget is ${totalBudget} ${input.currency}, which is ${overage} ${input.currency} over the strict limit of ${safeBudgetLimit} ${input.currency}.`,
      fixInstruction: `Reduce non-essential or over-allocated budget lines by at least ${overage} ${input.currency} so total budget <= ${safeBudgetLimit} ${input.currency}.`,
    });
  } else {
    hardChecks.push({
      name: "Budget Ceiling",
      passed: true,
      detail: `Allocated ${totalBudget} ${input.currency} within ${safeBudgetLimit} ${input.currency} ceiling (${budgetRemaining} ${input.currency} remaining).`,
    });
  }

  // 2. Budget Under-Allocation Check (< 80% of input.budget)
  const minAllocated = roundMoney(safeBudgetLimit * 0.8);
  const utilizationPct = safePercent(totalBudget, safeBudgetLimit);
  if (safeBudgetLimit > 0 && totalBudget < minAllocated) {
    const shortfall = roundMoney(minAllocated - totalBudget);
    hardChecks.push({
      name: "Budget Utilization (>= 80%)",
      passed: false,
      detail: `Allocated ${totalBudget} ${input.currency} (${utilizationPct}%) is below 80% threshold (${minAllocated} ${input.currency}).`,
    });
    issues.push({
      id: "DET-BUD-UNDER",
      source: "deterministic",
      severity: "warning",
      domain: "budget",
      title: `Budget under-allocated (${utilizationPct}% used)`,
      detail: `Only ${totalBudget} of ${safeBudgetLimit} ${input.currency} is allocated, leaving ${budgetRemaining} ${input.currency} unassigned (minimum 80% utilization = ${minAllocated} ${input.currency}).`,
      fixInstruction: `Allocate at least ${shortfall} ${input.currency} more to realistic production/catering quality upgrades or explicit reserve line items.`,
    });
  } else {
    hardChecks.push({
      name: "Budget Utilization (>= 80%)",
      passed: safeBudgetLimit > 0,
      detail:
        safeBudgetLimit > 0
          ? `${utilizationPct}% of budget allocated.`
          : "Invalid budget ceiling (<= 0).",
    });
  }

  // 3. Contingency Reserve Check (>= 5% of total budget)
  const contingencyItems = plan.budget.filter((item) => {
    const lowerName = `${item.category} ${item.item}`.toLowerCase();
    return (
      item.priority === "contingency" ||
      lowerName.includes("contingency") ||
      lowerName.includes("buffer") ||
      lowerName.includes("emergency")
    );
  });
  const contingencyTotal = roundMoney(
    contingencyItems.reduce((sum, item) => sum + Number(item.amount || 0), 0)
  );
  const minContingency = roundMoney(totalBudget * 0.05);
  const hasAdequateContingency =
    contingencyItems.length > 0 &&
    totalBudget > 0 &&
    contingencyTotal >= minContingency;

  if (!hasAdequateContingency) {
    hardChecks.push({
      name: "Contingency Reserve (>= 5%)",
      passed: false,
      detail:
        contingencyItems.length === 0
          ? "No contingency/buffer/emergency line item found."
          : `Contingency reserve (${contingencyTotal} ${input.currency}) is below 5% of total budget (${minContingency} ${input.currency}).`,
    });
    issues.push({
      id: "DET-BUD-CONTINGENCY",
      source: "deterministic",
      severity: "warning",
      domain: "budget",
      title: "Missing or insufficient contingency reserve (< 5%)",
      detail: `Found ${contingencyTotal} ${input.currency} in contingency items, below the required minimum of ${minContingency} ${input.currency} (5% of allocated budget).`,
      fixInstruction: `Add or increase a dedicated item with priority "contingency" to 8-12% of total budget while keeping total <= ${input.budget} ${input.currency}.`,
    });
  } else {
    const pct = totalBudget > 0 ? Math.round((contingencyTotal / totalBudget) * 100) : 0;
    hardChecks.push({
      name: "Contingency Reserve (>= 5%)",
      passed: true,
      detail: `Contingency reserve of ${contingencyTotal} ${input.currency} (${pct}% of allocated budget) present.`,
    });
  }

  // 4. Schedule Time Validity & Overlap Check
  interface ParsedBlock {
    index: number;
    id: string;
    title: string;
    startTime: string;
    endTime: string;
    startMin: number | null;
    endMin: number | null;
  }

  const parsedBlocks: ParsedBlock[] = plan.schedule.map((block, index) => ({
    index,
    id: block.id,
    title: block.title,
    startTime: block.startTime,
    endTime: block.endTime,
    startMin: parseTimeToMinutes(block.startTime),
    endMin: parseTimeToMinutes(block.endTime),
  }));

  let scheduleValid = true;

  for (const b of parsedBlocks) {
    if (b.startMin === null || b.endMin === null) {
      scheduleValid = false;
      issues.push({
        id: `DET-SCH-FORMAT-${b.index + 1}`,
        source: "deterministic",
        severity: "critical",
        domain: "schedule",
        title: `Invalid 24h time format in "${b.title}"`,
        detail: `Block ${b.id} ("${b.title}") has invalid start/end times (${b.startTime} - ${b.endTime}).`,
        fixInstruction: `Fix ${b.id} to use strict 24-hour HH:MM strings.`,
      });
      continue;
    }

    if (b.endMin <= b.startMin) {
      scheduleValid = false;
      issues.push({
        id: `DET-SCH-RANGE-${b.index + 1}`,
        source: "deterministic",
        severity: "critical",
        domain: "schedule",
        title: `End time <= start time in "${b.title}"`,
        detail: `Block ${b.id} ("${b.title}") runs from ${b.startTime} to ${b.endTime}, which has zero or negative duration.`,
        fixInstruction: `Adjust ${b.id} so endTime is strictly after startTime in 24-hour HH:MM format.`,
      });
    }
  }

  const validOrderedBlocks = parsedBlocks
    .filter(
      (b): b is ParsedBlock & { startMin: number; endMin: number } =>
        b.startMin !== null && b.endMin !== null && b.endMin > b.startMin
    )
    .sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);

  let overlapCount = 0;
  for (let i = 1; i < validOrderedBlocks.length; i++) {
    const prev = validOrderedBlocks[i - 1];
    const curr = validOrderedBlocks[i];
    if (curr.startMin < prev.endMin) {
      scheduleValid = false;
      overlapCount += 1;
      issues.push({
        id: `DET-SCH-OVERLAP-${overlapCount}`,
        source: "deterministic",
        severity: "critical",
        domain: "schedule",
        title: `Schedule overlap: "${prev.title}" & "${curr.title}"`,
        detail: `"${prev.title}" (${prev.startTime}-${prev.endTime}) overlaps with "${curr.title}" (${curr.startTime}-${curr.endTime}).`,
        fixInstruction: `Shift "${curr.title}" startTime to >= ${prev.endTime} or shorten "${prev.title}" endTime to <= ${curr.startTime} so blocks are strictly non-overlapping.`,
      });
    }
  }

  hardChecks.push({
    name: "Schedule Timing & Non-Overlap",
    passed: scheduleValid,
    detail: scheduleValid
      ? `All ${plan.schedule.length} schedule blocks have valid HH:MM intervals with zero overlaps.`
      : `Detected schedule time or overlap errors (${overlapCount} overlapping pair(s)).`,
  });

  // 5. Checklist Date Sanity Check
  let pastDateCount = 0;
  let preEventAfterEventCount = 0;
  let invalidDateCount = 0;

  for (const item of plan.checklist) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(item.dueDate)) {
      invalidDateCount += 1;
      issues.push({
        id: `DET-CHK-INVALID-${item.id}`,
        source: "deterministic",
        severity: "critical",
        domain: "checklist",
        title: `Invalid checklist due date on "${item.task}"`,
        detail: `Checklist item ${item.id} has non-ISO dueDate "${item.dueDate}".`,
        fixInstruction: `Set ${item.id} dueDate to a valid YYYY-MM-DD date between ${todayIso} and ${input.eventDate}.`,
      });
      continue;
    }

    if (item.phase === "pre-event" && item.dueDate > input.eventDate) {
      preEventAfterEventCount += 1;
      issues.push({
        id: `DET-CHK-AFTER-${item.id}`,
        source: "deterministic",
        severity: "critical",
        domain: "checklist",
        title: `Pre-event task due after event date`,
        detail: `Pre-event task "${item.task}" (${item.id}) is due ${item.dueDate}, which is after eventDate ${input.eventDate}.`,
        fixInstruction: `Move ${item.id} dueDate on or before ${input.eventDate} (and >= ${todayIso}).`,
      });
    }

    if (item.dueDate < todayIso && item.dueDate !== input.eventDate) {
      pastDateCount += 1;
      issues.push({
        id: `DET-CHK-PAST-${item.id}`,
        source: "deterministic",
        severity: "warning",
        domain: "checklist",
        title: `Checklist task scheduled in the past`,
        detail: `Task "${item.task}" (${item.id}) has dueDate ${item.dueDate}, which is earlier than today (${todayIso}).`,
        fixInstruction: `Reschedule ${item.id} dueDate to >= ${todayIso}${
          item.phase === "pre-event" ? ` and <= ${input.eventDate}` : ""
        }.`,
      });
    }
  }

  const datesPassed =
    invalidDateCount === 0 &&
    preEventAfterEventCount === 0 &&
    pastDateCount === 0;

  hardChecks.push({
    name: "Checklist Date Sanity",
    passed: datesPassed,
    detail: datesPassed
      ? `All ${plan.checklist.length} checklist dates are valid relative to ${todayIso} and ${input.eventDate}.`
      : `Found ${preEventAfterEventCount} pre-event task(s) after eventDate, ${pastDateCount} past task(s), and ${invalidDateCount} invalid date(s).`,
  });

  // 6. Completeness Check (>= 6 schedule, >= 5 budget, >= 10 checklist)
  const missingCompleteness: string[] = [];
  if (plan.schedule.length < 6) {
    missingCompleteness.push(`schedule has ${plan.schedule.length} (< 6)`);
    issues.push({
      id: "DET-COMP-SCHEDULE",
      source: "deterministic",
      severity: "warning",
      domain: "schedule",
      title: `Schedule under minimum depth (${plan.schedule.length}/6 blocks)`,
      detail: `Schedule only contains ${plan.schedule.length} blocks; minimum required is 6 (recommended 8-12).`,
      fixInstruction:
        "Expand the schedule to at least 6-10 distinct, non-overlapping operational blocks covering setup, program, breaks, and teardown.",
    });
  }
  if (plan.budget.length < 5) {
    missingCompleteness.push(`budget has ${plan.budget.length} (< 5)`);
    issues.push({
      id: "DET-COMP-BUDGET",
      source: "deterministic",
      severity: "warning",
      domain: "budget",
      title: `Budget under minimum granularity (${plan.budget.length}/5 lines)`,
      detail: `Budget only contains ${plan.budget.length} line items; minimum required is 5 (recommended 6-9).`,
      fixInstruction:
        "Break down costs into at least 5-8 transparent line items including venue, catering, AV/ops, and contingency.",
    });
  }
  if (plan.checklist.length < 10) {
    missingCompleteness.push(`checklist has ${plan.checklist.length} (< 10)`);
    issues.push({
      id: "DET-COMP-CHECKLIST",
      source: "deterministic",
      severity: "warning",
      domain: "checklist",
      title: `Checklist under minimum coverage (${plan.checklist.length}/10 tasks)`,
      detail: `Checklist only contains ${plan.checklist.length} tasks; minimum required is 10 (recommended 12-16).`,
      fixInstruction:
        "Add concrete tasks across pre-event, day-of, and post-event phases to reach at least 10-14 actionable items.",
    });
  }

  hardChecks.push({
    name: "Plan Completeness (>=6 sch / >=5 bud / >=10 chk)",
    passed: missingCompleteness.length === 0,
    detail:
      missingCompleteness.length === 0
        ? `Schedule (${plan.schedule.length}), budget (${plan.budget.length}), and checklist (${plan.checklist.length}) meet depth minimums.`
        : `Under minimum thresholds: ${missingCompleteness.join(", ")}.`,
  });

  const readinessScore = computeReadinessScore(issues);

  return {
    hardChecks,
    issues,
    totalBudget,
    budgetRemaining,
    readinessScore,
  };
}
