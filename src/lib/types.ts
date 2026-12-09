import { z } from "zod";

export const CurrencySchema = z.enum(["INR", "USD", "EUR"]);
export type Currency = z.infer<typeof CurrencySchema>;

export const CrisisTypeSchema = z.enum([
  "budget_cut",
  "guest_surge",
  "venue_delay",
  "custom",
]);
export type CrisisType = z.infer<typeof CrisisTypeSchema>;

export const CrisisSchema = z.object({
  type: CrisisTypeSchema,
  label: z.string().min(1),
  description: z.string().min(1),
});
export type CrisisInput = z.infer<typeof CrisisSchema>;

export const Time24hRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
export const DateIsoRegex = /^\d{4}-\d{2}-\d{2}$/;

export const ScheduleItemSchema = z.object({
  id: z.string().min(1),
  startTime: z
    .string()
    .regex(Time24hRegex, "startTime must be strict 24-hour HH:MM format"),
  endTime: z
    .string()
    .regex(Time24hRegex, "endTime must be strict 24-hour HH:MM format"),
  title: z.string().min(1),
  owner: z.string().min(1),
  locationZone: z.string().min(1),
  notes: z.string(),
  bufferAfterMins: z.number().int().min(0),
});
export type ScheduleItem = z.infer<typeof ScheduleItemSchema>;

export const BudgetItemPrioritySchema = z.enum([
  "essential",
  "recommended",
  "contingency",
]);
export type BudgetItemPriority = z.infer<typeof BudgetItemPrioritySchema>;

export const BudgetItemSchema = z.object({
  id: z.string().min(1),
  category: z.string().min(1),
  item: z.string().min(1),
  amount: z.number().nonnegative(),
  basis: z.string().min(1),
  priority: BudgetItemPrioritySchema,
});
export type BudgetItem = z.infer<typeof BudgetItemSchema>;

export const ChecklistPhaseSchema = z.enum(["pre-event", "day-of", "post-event"]);
export type ChecklistPhase = z.infer<typeof ChecklistPhaseSchema>;

export const ChecklistPrioritySchema = z.enum(["high", "medium", "low"]);
export type ChecklistPriority = z.infer<typeof ChecklistPrioritySchema>;

export const ChecklistItemSchema = z.object({
  id: z.string().min(1),
  task: z.string().min(1),
  phase: ChecklistPhaseSchema,
  dueDate: z
    .string()
    .regex(DateIsoRegex, "dueDate must be YYYY-MM-DD format"),
  owner: z.string().min(1),
  priority: ChecklistPrioritySchema,
  completed: z.boolean(),
});
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;

export const EventPlanSchema = z.object({
  schedule: z.array(ScheduleItemSchema).min(1),
  budget: z.array(BudgetItemSchema).min(1),
  checklist: z.array(ChecklistItemSchema).min(1),
});
export type EventPlan = z.infer<typeof EventPlanSchema>;

export const EventInputSchema = z.object({
  eventType: z.string().trim().min(1, "eventType is required"),
  eventName: z.string().trim().optional(),
  eventDate: z
    .string()
    .regex(DateIsoRegex, "eventDate must be YYYY-MM-DD format"),
  budget: z.number().positive("budget must be positive"),
  currency: CurrencySchema,
  guests: z.number().int().positive("guests must be a positive integer"),
  notes: z.string().trim().optional().default(""),
  crisis: CrisisSchema.optional(),
  previousPlan: EventPlanSchema.optional(),
});
export type EventInput = z.infer<typeof EventInputSchema>;

export const TaskAssignmentTrackSchema = z.enum([
  "schedule",
  "budget",
  "checklist",
]);
export type TaskAssignmentTrack = z.infer<typeof TaskAssignmentTrackSchema>;

export const TaskAssignmentSchema = z.object({
  id: z.string().min(1),
  track: TaskAssignmentTrackSchema,
  title: z.string().min(1),
  instructions: z.string().min(1),
  targetMetric: z.string().min(1),
});
export type TaskAssignment = z.infer<typeof TaskAssignmentSchema>;

export const MastermindBriefSchema = z.object({
  eventSummary: z.string().min(1),
  daysUntilEvent: z.number().int(),
  budgetPerGuest: z.number().nonnegative(),
  planningStrategy: z.string().min(1),
  hardConstraints: z.array(z.string().min(1)).min(4),
  taskAssignments: z.array(TaskAssignmentSchema).min(4).max(8),
});
export type MastermindBrief = z.infer<typeof MastermindBriefSchema>;

export const AuditSourceSchema = z.enum(["deterministic", "ai_critic"]);
export type AuditSource = z.infer<typeof AuditSourceSchema>;

export const AuditSeveritySchema = z.enum(["critical", "warning"]);
export type AuditSeverity = z.infer<typeof AuditSeveritySchema>;

export const AuditDomainSchema = z.enum([
  "budget",
  "schedule",
  "checklist",
  "logistics",
]);
export type AuditDomain = z.infer<typeof AuditDomainSchema>;

export const AuditIssueSchema = z.object({
  id: z.string().min(1),
  source: AuditSourceSchema,
  severity: AuditSeveritySchema,
  domain: AuditDomainSchema,
  title: z.string().min(1),
  detail: z.string().min(1),
  fixInstruction: z.string().min(1),
});
export type AuditIssue = z.infer<typeof AuditIssueSchema>;

export const HardCheckSchema = z.object({
  name: z.string().min(1),
  passed: z.boolean(),
  detail: z.string().min(1),
});
export type HardCheck = z.infer<typeof HardCheckSchema>;

export const DevilsAdvocateReportSchema = z.object({
  passed: z.boolean(),
  verdict: z.string().min(1),
  readinessScore: z.number().min(0).max(100),
  hardChecks: z.array(HardCheckSchema),
  issues: z.array(AuditIssueSchema),
});
export type DevilsAdvocateReport = z.infer<typeof DevilsAdvocateReportSchema>;

export const DevilsAdvocateAiIssueSchema = z.object({
  id: z.string().min(1),
  severity: AuditSeveritySchema,
  domain: AuditDomainSchema,
  title: z.string().min(1),
  detail: z.string().min(1),
  fixInstruction: z.string().min(1),
});

export const DevilsAdvocateAiOutputSchema = z.object({
  verdict: z.string().min(1),
  issues: z.array(DevilsAdvocateAiIssueSchema).min(3).max(8),
});
export type DevilsAdvocateAiOutput = z.infer<typeof DevilsAdvocateAiOutputSchema>;

export const RevisionLogItemSchema = z.object({
  issueId: z.string().min(1),
  domain: z.string().min(1),
  before: z.string().min(1),
  after: z.string().min(1),
  actionTaken: z.string().min(1),
});
export type RevisionLogItem = z.infer<typeof RevisionLogItemSchema>;

export const WorkhorseRevisionSchema = z.object({
  plan: EventPlanSchema,
  changesMade: z.array(RevisionLogItemSchema).min(1),
  summary: z.string().min(1),
});
export type WorkhorseRevision = z.infer<typeof WorkhorseRevisionSchema>;

export interface DeterministicAuditResult {
  hardChecks: HardCheck[];
  issues: AuditIssue[];
  totalBudget: number;
  budgetRemaining: number;
  readinessScore: number;
}

export type PipelineStage =
  | "mastermind"
  | "workhorse_v1"
  | "devils_advocate"
  | "workhorse_v2"
  | "final_audit";

export interface PlanMetrics {
  scheduleCount: number;
  budgetCount: number;
  checklistCount: number;
  totalBudget: number;
  budgetRemaining: number;
}

export interface PipelineResult {
  input: EventInput;
  brief: MastermindBrief;
  v1Plan: EventPlan;
  v1Metrics: PlanMetrics;
  auditV1: DevilsAdvocateReport;
  v2Revision: WorkhorseRevision;
  v2Metrics: PlanMetrics;
  auditV2: DevilsAdvocateReport;
}

export type PipelineSSEEvent =
  | {
      type: "stage_start";
      stage: PipelineStage;
      label: string;
      timestamp: string;
    }
  | {
      type: "stage_complete";
      stage: "mastermind";
      data: MastermindBrief;
      durationMs: number;
      timestamp: string;
    }
  | {
      type: "stage_complete";
      stage: "workhorse_v1";
      data: { plan: EventPlan; metrics: PlanMetrics };
      durationMs: number;
      timestamp: string;
    }
  | {
      type: "stage_complete";
      stage: "devils_advocate";
      data: DevilsAdvocateReport;
      durationMs: number;
      timestamp: string;
    }
  | {
      type: "stage_complete";
      stage: "workhorse_v2";
      data: { revision: WorkhorseRevision; metrics: PlanMetrics };
      durationMs: number;
      timestamp: string;
    }
  | {
      type: "stage_complete";
      stage: "final_audit";
      data: DevilsAdvocateReport;
      durationMs: number;
      timestamp: string;
    }
  | {
      type: "pipeline_done";
      data: PipelineResult;
      totalDurationMs: number;
      timestamp: string;
    }
  | {
      type: "pipeline_error";
      stage?: PipelineStage;
      error: string;
      timestamp: string;
    };
