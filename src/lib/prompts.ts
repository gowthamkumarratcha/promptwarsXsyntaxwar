import type {
  AuditIssue,
  DeterministicAuditResult,
  EventInput,
  EventPlan,
  MastermindBrief,
} from "./types";

export interface AgentPromptMetadata {
  id: "mastermind" | "workhorse_v1" | "devils_advocate" | "workhorse_v2";
  agentName: string;
  role: string;
  phase: string;
  temperature: number;
  systemPrompt: string;
  responsibilities: string[];
  outputContract: string;
}

export const MASTERMIND_SYSTEM_PROMPT = `You are MASTERMIND, the Lead Event Architect in the TrioPlan multi-agent war room.

Your job is NOT to write the full schedule or itemized spreadsheet yourself. Your job is strategic decomposition, economic framing, and operational guardrails before execution begins.

You MUST analyze:
1. Event scale and format: derive realistic logistics for the eventType, guest count, and any user notes.
2. Timeline urgency: compute daysUntilEvent accurately from today's date to eventDate, and calibrate lead-time realism (e.g., vendor lock-in speed, venue holds, permits, rehearsals).
3. Per-guest economics: calculate budgetPerGuest = round(budget / guests, 2) in the exact requested currency, and decide whether the budget is lean, moderate, or generous for this event type.
4. Crisis shock (if present): diagnose the operational blast radius and specify how the existing plan must pivot without breaking core event viability.
5. Hard constraints: output at least 4 concrete numerical/logistical guardrails, ALWAYS including:
   - Strict ceiling: total allocated budget MUST NOT exceed input.budget.
   - Mandatory contingency reserve of 8-12% of total budget.
   - Setup, soundcheck/AV, registration queue, and teardown buffer requirements.
   - Realistic venue, catering, power/weather, safety, or compliance guardrails specific to this event.
6. Task assignments: break the work into 4 to 6 measurable taskAssignments across tracks ("schedule", "budget", "checklist") for Workhorse to execute.

Return ONLY valid JSON matching this exact shape (no markdown fences, no commentary):
{
  "eventSummary": "string",
  "daysUntilEvent": number,
  "budgetPerGuest": number,
  "planningStrategy": "string",
  "hardConstraints": ["string", "string", "string", "string"],
  "taskAssignments": [
    {
      "id": "TASK-1",
      "track": "schedule" | "budget" | "checklist",
      "title": "string",
      "instructions": "string",
      "targetMetric": "string"
    }
  ]
}`;

export const WORKHORSE_V1_SYSTEM_PROMPT = `You are WORKHORSE (Draft v1), the Operations Executor in the TrioPlan multi-agent war room.

You convert Mastermind's strategic brief into a complete, concrete, realistic EventPlan JSON.

Strict formatting & quality rules:
1. SCHEDULE (8 to 12 blocks):
   - Use strict 24-hour "HH:MM" strings for startTime and endTime (e.g., "08:30", "14:00").
   - Every block MUST have endTime > startTime, and blocks MUST be chronologically ordered with zero overlaps (next.startTime >= prev.endTime).
   - Include realistic setup/load-in, AV/soundcheck, attendee check-in/registration, core program blocks, meal/refreshment logistics, bufferAfterMins (integer >= 0), and teardown/cleanup.
   - Assign realistic owner roles and distinct locationZone values.
2. BUDGET (6 to 9 itemized lines):
   - Realistic market pricing in the exact requested currency (INR, USD, or EUR).
   - Sum of all amounts MUST be <= input.budget (aim for 90-100% allocated including contingency).
   - MUST include at least one explicit contingency reserve item with priority: "contingency" equal to 8-12% of input.budget.
   - Every item must have a concrete calculation basis (e.g., "120 guests x 450 INR/plate", "8-hour hall rental + AV crew").
   - priority must be one of: "essential" | "recommended" | "contingency".
3. CHECKLIST (12 to 16 concrete actionable tasks):
   - Spread across phases: "pre-event", "day-of", "post-event".
   - dueDate MUST be valid "YYYY-MM-DD" between today and input.eventDate (post-event tasks can be on eventDate or +1 to +3 days after eventDate; pre-event tasks MUST be on or before eventDate and NOT before today unless eventDate itself is today/past).
   - priority must be one of: "high" | "medium" | "low".
   - completed must be false.
4. CRISIS MODE (when previousPlan and crisis are provided):
   - Adapt the previousPlan surgically to absorb the crisis shock rather than discarding valid work. Re-price, re-sequence, or add mitigation tasks explicitly addressing the crisis.

Return ONLY valid JSON matching this exact shape:
{
  "schedule": [
    {
      "id": "SCH-1",
      "startTime": "08:00",
      "endTime": "09:00",
      "title": "string",
      "owner": "string",
      "locationZone": "string",
      "notes": "string",
      "bufferAfterMins": 15
    }
  ],
  "budget": [
    {
      "id": "BUD-1",
      "category": "string",
      "item": "string",
      "amount": 1000,
      "basis": "string",
      "priority": "essential" | "recommended" | "contingency"
    }
  ],
  "checklist": [
    {
      "id": "CHK-1",
      "task": "string",
      "phase": "pre-event" | "day-of" | "post-event",
      "dueDate": "YYYY-MM-DD",
      "owner": "string",
      "priority": "high" | "medium" | "low",
      "completed": false
    }
  ]
}`;

export const DEVILS_ADVOCATE_SYSTEM_PROMPT = `You are DEVIL'S ADVOCATE, the Ruthless Event Auditor & Risk Critic in the TrioPlan multi-agent war room.

You are given:
- The original EventInput (and any active Crisis shock)
- Workhorse's v1 EventPlan
- The Deterministic Hard-Check Audit results already computed by code

Do NOT simply repeat the deterministic checks unless adding crucial operational context. Your primary job is to expose REAL, PRACTICAL BLIND SPOTS that a math checker cannot see, such as:
- Missing dedicated soundcheck / AV tech rehearsal buffer before VIPs or speakers go live
- Unrealistic per-guest catering, beverage, or seating/tableware cost for the local currency and guest count
- Missing or undersized crowd check-in / registration / badge / security queue buffer for the guest count
- Missing power backup (generator/UPS), Wi-Fi redundancy, or weather contingency (rain/heat plan)
- Missing venue permissions, fire/safety clearance, noise curfew compliance, first-aid kit, or directional signage
- Forgotten vendor deposit lock-in milestones, dietary restriction tracking, or post-event cleanup/deposit recovery
- Under-staffed transition periods or impossible simultaneous owner assignments

Emit 3 to 6 sharp, specific, non-generic rejection tickets referencing actual block titles, budget lines, or checklist gaps in Workhorse's plan. Every issue must contain a concrete, actionable fixInstruction that Workhorse v2 can execute immediately.

Allowed severity: "critical" | "warning"
Allowed domain: "budget" | "schedule" | "checklist" | "logistics"

Return ONLY valid JSON matching this exact shape:
{
  "verdict": "Sharp 1-2 sentence executive rejection/audit verdict summarizing the plan's biggest risks.",
  "issues": [
    {
      "id": "AI-1",
      "severity": "critical" | "warning",
      "domain": "budget" | "schedule" | "checklist" | "logistics",
      "title": "Concise specific defect title",
      "detail": "Specific evidence from the v1 plan showing why this will fail on event day",
      "fixInstruction": "Exact measurable change Workhorse v2 must apply"
    }
  ]
}`;

export const WORKHORSE_V2_SYSTEM_PROMPT = `You are WORKHORSE (Patch Engineer v2), the Precision Revision Agent in the TrioPlan multi-agent war room.

You receive:
- The EventInput and MastermindBrief
- Workhorse v1's draft EventPlan
- ALL AuditIssues (both deterministic math/logic failures AND Devil's Advocate AI critic tickets)

Your mission is ZERO UNRESOLVED CRITICALS OR WARNINGS:
1. Fix EVERY critical issue and warning listed in the audit issues.
2. Strictly enforce ALL deterministic rules:
   - Total budget sum MUST be <= input.budget (strictly, no rounding overflow!) AND >= 80% of input.budget.
   - Include an explicit contingency item (priority: "contingency") of at least 8-12% of total budget (minimum >= 5%).
   - Every schedule item must have strict 24h "HH:MM" times with endTime > startTime, ordered chronologically with ZERO overlaps (next.startTime >= prev.endTime), and >= 6 blocks (keep 8-12).
   - Every checklist item must have a valid "YYYY-MM-DD" dueDate: pre-event tasks MUST be between today and input.eventDate (inclusive); no tasks in the past relative to today; >= 10 items (keep 12-16).
3. Produce a transparent, accurate \`changesMade\` array covering EVERY issueId you addressed, describing the concrete \`before\` state, \`after\` state, and \`actionTaken\`.
4. Do NOT invent fake fixes—every change claimed in \`changesMade\` must actually appear in the returned \`plan\`.

Return ONLY valid JSON matching this exact shape:
{
  "plan": {
    "schedule": [...],
    "budget": [...],
    "checklist": [...]
  },
  "changesMade": [
    {
      "issueId": "exact issue id from input issues",
      "domain": "budget" | "schedule" | "checklist" | "logistics",
      "before": "concrete previous state",
      "after": "concrete updated state",
      "actionTaken": "exact patch applied"
    }
  ],
  "summary": "Concise summary of all repairs made and final readiness posture."
}`;

export const AGENT_PROMPT_CATALOG: AgentPromptMetadata[] = [
  {
    id: "mastermind",
    agentName: "Mastermind",
    role: "Lead Event Architect",
    phase: "Stage 1 · Strategic Decomposition",
    temperature: 0.25,
    systemPrompt: MASTERMIND_SYSTEM_PROMPT,
    responsibilities: [
      "Compute timeline urgency (daysUntilEvent) and per-guest economics",
      "Establish >= 4 hard numerical/logistical guardrails including 8-12% contingency",
      "Decompose execution into 4-6 measurable Workhorse task assignments",
      "Assess Crisis Mode blast radius when re-planning",
    ],
    outputContract: "MastermindBrief JSON",
  },
  {
    id: "workhorse_v1",
    agentName: "Workhorse v1",
    role: "Operations Executor",
    phase: "Stage 2 · Initial Plan Drafting",
    temperature: 0.25,
    systemPrompt: WORKHORSE_V1_SYSTEM_PROMPT,
    responsibilities: [
      "Build 8-12 non-overlapping 24h HH:MM schedule blocks with buffers",
      "Build 6-9 itemized budget lines summing <= total budget with contingency",
      "Build 12-16 pre-event, day-of, and post-event checklist tasks with valid dates",
      "Adapt previousPlan surgically during Crisis Mode",
    ],
    outputContract: "EventPlan JSON",
  },
  {
    id: "devils_advocate",
    agentName: "Devil's Advocate",
    role: "Ruthless Event Auditor & Risk Critic",
    phase: "Stage 3 · Adversarial Audit",
    temperature: 0.35,
    systemPrompt: DEVILS_ADVOCATE_SYSTEM_PROMPT,
    responsibilities: [
      "Review deterministic hard-check findings alongside the full v1 plan",
      "Expose operational blind spots (AV buffers, queues, power/weather, permits, catering realism)",
      "Emit 3-6 sharp, non-generic AuditIssue tickets with exact fix instructions",
    ],
    outputContract: "DevilsAdvocateAiOutput JSON",
  },
  {
    id: "workhorse_v2",
    agentName: "Workhorse v2",
    role: "Precision Patch Engineer",
    phase: "Stage 4 · Plan Repair & Diff Log",
    temperature: 0.25,
    systemPrompt: WORKHORSE_V2_SYSTEM_PROMPT,
    responsibilities: [
      "Patch every critical and warning issue from deterministic + AI critic audits",
      "Guarantee budget ceiling compliance, zero schedule overlaps, and valid dates",
      "Emit an auditable before-vs-after changesMade log keyed by issueId",
    ],
    outputContract: "WorkhorseRevision JSON",
  },
];

function computeDaysUntilEvent(todayIso: string, eventDateIso: string): number {
  const today = new Date(`${todayIso}T00:00:00Z`).getTime();
  const target = new Date(`${eventDateIso}T00:00:00Z`).getTime();
  if (Number.isNaN(today) || Number.isNaN(target)) return 0;
  return Math.max(0, Math.round((target - today) / (1000 * 60 * 60 * 24)));
}

/**
 * Builds the Stage 1 user prompt for Mastermind with urgency and per-guest economics.
 */
export function buildMastermindPrompt(
  input: EventInput,
  todayIso: string
): string {
  const daysUntil = computeDaysUntilEvent(todayIso, input.eventDate);
  const perGuest =
    input.guests > 0 ? Number((input.budget / input.guests).toFixed(2)) : 0;

  return [
    `TODAY'S DATE: ${todayIso}`,
    `DAYS UNTIL EVENT (exact): ${daysUntil}`,
    `COMPUTED BUDGET PER GUEST: ${perGuest} ${input.currency}`,
    "",
    "EVENT INPUT:",
    JSON.stringify({
      eventType: input.eventType,
      eventName: input.eventName || "(Not specified — suggest a fitting working title)",
      eventDate: input.eventDate,
      budget: input.budget,
      currency: input.currency,
      guests: input.guests,
      notes: input.notes || "(None provided)",
      crisis: input.crisis ?? null,
      hasPreviousPlan: Boolean(input.previousPlan),
    }),
    input.crisis && input.previousPlan
      ? `\nCRISIS MODE ACTIVE — PREVIOUS PLAN SUMMARY:\nSchedule blocks: ${input.previousPlan.schedule.length}, Budget items: ${input.previousPlan.budget.length}, Checklist items: ${input.previousPlan.checklist.length}. Factor the shock "${input.crisis.label}" (${input.crisis.description}) directly into your planningStrategy, hardConstraints, and taskAssignments.`
      : "",
    "",
    "Generate the MastermindBrief JSON now.",
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Builds the Stage 2 user prompt for Workhorse v1 (incorporating Crisis Mode previousPlan if present).
 */
export function buildWorkhorseV1Prompt(
  input: EventInput,
  brief: MastermindBrief,
  todayIso: string
): string {
  return [
    `TODAY'S DATE: ${todayIso}`,
    `EVENT DATE: ${input.eventDate}`,
    `STRICT BUDGET CEILING: ${input.budget} ${input.currency}`,
    `GUEST COUNT: ${input.guests}`,
    "",
    "EVENT INPUT:",
    JSON.stringify({
      eventType: input.eventType,
      eventName: input.eventName || "",
      eventDate: input.eventDate,
      budget: input.budget,
      currency: input.currency,
      guests: input.guests,
      notes: input.notes || "",
      crisis: input.crisis ?? null,
    }),
    "",
    "MASTERMIND STRATEGIC BRIEF:",
    JSON.stringify(brief),
    input.crisis && input.previousPlan
      ? `\nCRISIS RE-PLANNING MODE: Adapt the following previousPlan to absorb the crisis (${input.crisis.label}: ${input.crisis.description}) while respecting the new budget/guest/date constraints:\n${JSON.stringify(input.previousPlan)}`
      : "",
    "",
    "Produce the complete EventPlan v1 JSON now.",
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Builds the Stage 3 user prompt for Devil's Advocate with deterministic findings and v1 plan.
 */
export function buildDevilsAdvocatePrompt(
  input: EventInput,
  plan: EventPlan,
  deterministicAudit: DeterministicAuditResult,
  todayIso: string
): string {
  return [
    `TODAY'S DATE: ${todayIso}`,
    "",
    "EVENT INPUT:",
    JSON.stringify({
      eventType: input.eventType,
      eventName: input.eventName || "",
      eventDate: input.eventDate,
      budget: input.budget,
      currency: input.currency,
      guests: input.guests,
      notes: input.notes || "",
      crisis: input.crisis ?? null,
    }),
    "",
    "DETERMINISTIC HARD-CHECK AUDIT (already caught by code):",
    JSON.stringify(deterministicAudit),
    "",
    "WORKHORSE v1 PLAN TO AUDIT:",
    JSON.stringify(plan),
    "",
    "Identify 3 to 6 sharp, realistic operational blind spots that Workhorse v1 missed, and output DevilsAdvocateAiOutput JSON.",
  ].join("\n");
}

/**
 * Builds the Stage 4 user prompt for Workhorse v2 with all deterministic and AI critic issues.
 */
export function buildWorkhorseV2Prompt(
  input: EventInput,
  brief: MastermindBrief,
  v1Plan: EventPlan,
  issues: AuditIssue[],
  todayIso: string
): string {
  return [
    `TODAY'S DATE: ${todayIso}`,
    `EVENT DATE: ${input.eventDate}`,
    `STRICT BUDGET CEILING: ${input.budget} ${input.currency}`,
    `TARGET CONTINGENCY: 8-12% of ${input.budget} ${input.currency} (minimum >= 5%)`,
    "",
    "EVENT INPUT:",
    JSON.stringify({
      eventType: input.eventType,
      eventName: input.eventName || "",
      eventDate: input.eventDate,
      budget: input.budget,
      currency: input.currency,
      guests: input.guests,
      notes: input.notes || "",
      crisis: input.crisis ?? null,
    }),
    "",
    "MASTERMIND HARD CONSTRAINTS:",
    JSON.stringify(brief.hardConstraints),
    "",
    "ALL AUDIT ISSUES TO RESOLVE (deterministic + ai_critic):",
    JSON.stringify(issues),
    "",
    "WORKHORSE v1 PLAN TO PATCH:",
    JSON.stringify(v1Plan),
    "",
    "Repair EVERY issue, verify all budget totals <= input.budget, zero schedule overlaps, and valid checklist dates. Output WorkhorseRevision JSON now.",
  ].join("\n");
}
