"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  Hammer,
  ListChecks,
  Loader2,
  MapPin,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  Wallet,
} from "lucide-react";
import {
  parseTimeToMinutes,
  runDeterministicAudit,
} from "@/lib/auditor";
import { formatMoney } from "@/lib/exportUtils";
import { EVENT_PRESETS, type EventPreset } from "@/lib/presets";
import type {
  AuditIssue,
  BudgetItem,
  ChecklistItem,
  ChecklistPhase,
  ChecklistPriority,
  DevilsAdvocateReport,
  EventInput,
  EventPlan,
  MastermindBrief,
  PipelineStage,
  RevisionLogItem,
} from "@/lib/types";

export type WorkspaceTab = "schedule" | "budget" | "checklist" | "audit";

interface PlanWorkspaceProps {
  isStreaming: boolean;
  activeStage: PipelineStage | null;
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  todayIso: string;
  input: EventInput | null;
  brief: MastermindBrief | null;
  v1Plan: EventPlan | null;
  baselinePlan: EventPlan | null;
  finalPlan: EventPlan | null;
  isBudgetModified: boolean;
  auditV1: DevilsAdvocateReport | null;
  auditV2: DevilsAdvocateReport | null;
  changesMade: RevisionLogItem[];
  onLaunchPreset: (preset: EventPreset) => void;
  onUpdateBudgetAmount: (itemId: string, nextAmount: number) => void;
  onResetBudget: () => void;
  onToggleChecklist: (itemId: string) => void;
  onAddChecklistItem: (item: Omit<ChecklistItem, "id" | "completed">) => void;
  onDeleteChecklistItem: (itemId: string) => void;
}

function formatDurationMinutes(start: string, end: string): string {
  const s = parseTimeToMinutes(start);
  const e = parseTimeToMinutes(end);
  if (s === null || e === null || e <= s) return "—";
  const diff = e - s;
  const hrs = Math.floor(diff / 60);
  const mins = diff % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

const PRIORITY_COLORS: Record<BudgetItem["priority"], string> = {
  essential: "#FF8A3D",
  recommended: "#FFD45C",
  contingency: "#8FD694",
};

const PRIORITY_LABELS: Record<BudgetItem["priority"], string> = {
  essential: "Essential",
  recommended: "Recommended",
  contingency: "Contingency",
};

export function PlanWorkspace({
  isStreaming,
  activeStage,
  activeTab,
  onTabChange,
  todayIso,
  input,
  brief,
  v1Plan,
  baselinePlan,
  finalPlan,
  isBudgetModified,
  auditV1,
  auditV2,
  changesMade,
  onLaunchPreset,
  onUpdateBudgetAmount,
  onResetBudget,
  onToggleChecklist,
  onAddChecklistItem,
  onDeleteChecklistItem,
}: PlanWorkspaceProps) {
  const [phaseFilter, setPhaseFilter] = useState<"all" | ChecklistPhase>("all");
  const [priorityFilter, setPriorityFilter] = useState<
    "all" | ChecklistPriority
  >("all");

  // Inline custom checklist item state
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskPhase, setNewTaskPhase] = useState<ChecklistPhase>("pre-event");
  const [newTaskPriority, setNewTaskPriority] =
    useState<ChecklistPriority>("medium");
  const [newTaskOwner, setNewTaskOwner] = useState("Event Lead");
  const [newTaskDate, setNewTaskDate] = useState("");

  const displayPlan = finalPlan ?? v1Plan;
  const isDraftPreview = Boolean(!finalPlan && v1Plan);

  const baselineDetAudit = useMemo(() => {
    if (!todayIso || !input || !baselinePlan) return null;
    return runDeterministicAudit(input, baselinePlan, todayIso);
  }, [todayIso, input, baselinePlan]);

  const liveDetAudit = useMemo(() => {
    if (!todayIso || !input || !finalPlan) return null;
    return runDeterministicAudit(input, finalPlan, todayIso);
  }, [todayIso, input, finalPlan]);

  // Empty state before any run
  if (!displayPlan && !isStreaming) {
    return (
      <section className="no-print space-y-6">
        {/* Studio Overview Hero */}
        <div className="rounded-xl border border-[#26292E] bg-[#16181D] p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[#FF8A3D]/40 bg-[#FF8A3D]/10 px-2.5 py-0.5 font-mono text-[11px] text-[#FF8A3D]">
              Autonomous Adversarial Planning
            </span>
            <span className="font-mono text-[11px] text-[#9CA3AF]">
              Deterministic Math Auditor + Gemini Critic Loop
            </span>
          </div>

          <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-[#F3F4F6] sm:text-3xl">
            Three specialized agents stress-test your event before day zero.
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#9CA3AF]">
            Instead of a single fragile prompt, TrioPlan splits planning into
            architecture, execution, adversarial auditing, and verified patching—catching
            budget overruns, schedule overlaps, and logistical blind spots
            automatically.
          </p>

          {/* 3 Agent Cards */}
          <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-[#26292E] bg-[#0F1012] p-4">
              <div className="flex items-center gap-2">
                <BrainCircuit className="h-4 w-4 text-[#FF8A3D]" />
                <span className="font-display text-sm font-semibold text-[#F3F4F6]">
                  Mastermind
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#9CA3AF]">
                Computes timeline urgency, per-guest unit economics, 8–12%
                contingency guardrails, and measurable task assignments.
              </p>
            </div>

            <div className="rounded-xl border border-[#26292E] bg-[#0F1012] p-4">
              <div className="flex items-center gap-2">
                <Hammer className="h-4 w-4 text-[#FFD45C]" />
                <span className="font-display text-sm font-semibold text-[#F3F4F6]">
                  Workhorse (v1 → v2)
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#9CA3AF]">
                Drafts 24h schedules, itemized budgets, and phased checklists—then
                surgically patches every audit defect with a full before/after diff.
              </p>
            </div>

            <div className="rounded-xl border border-[#26292E] bg-[#0F1012] p-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#FF9EB1]" />
                <span className="font-display text-sm font-semibold text-[#F3F4F6]">
                  Devil&apos;s Advocate
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#9CA3AF]">
                Combines hard mathematical checks (budget ceiling, time clashes,
                date sanity) with AI risk critique (AV buffers, queues, power).
              </p>
            </div>
          </div>
        </div>

        {/* 1-Click Starter Presets */}
        <div className="rounded-xl border border-[#26292E] bg-[#16181D] p-6">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#FF8A3D]" />
            <h2 className="font-display text-base font-semibold text-[#F3F4F6]">
              Launch a Live Run in One Click
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#9CA3AF]">
            Choose a scenario below to populate the command bar and immediately
            deploy all 5 pipeline stages.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            {EVENT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onLaunchPreset(preset)}
                className="group flex flex-col justify-between rounded-xl border border-[#26292E] bg-[#0F1012] p-4 text-left transition-colors hover:border-[#FF8A3D]/60 hover:bg-[#1E2128]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-[#F3F4F6] group-hover:text-[#FF8A3D]">
                      {preset.label}
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#6B7280] transition-transform group-hover:translate-x-0.5 group-hover:text-[#FF8A3D]" />
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-[#FFD45C]">
                    {formatMoney(preset.budget, preset.currency)} ·{" "}
                    {preset.guests} guests
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-[#9CA3AF]">
                    {preset.notes}
                  </p>
                </div>
                <div className="mt-3 font-mono text-[10px] text-[#8FD694]">
                  Run {preset.daysOut}d out →
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
    );
  }

  // Streaming skeleton before v1 arrives
  if (!displayPlan && isStreaming) {
    return (
      <section className="no-print rounded-xl border border-[#26292E] bg-[#16181D] p-8">
        <div className="flex items-center gap-3">
          <Loader2 className="h-5 w-5 animate-spin text-[#FF8A3D]" />
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F3F4F6]">
              {activeStage === "mastermind"
                ? "Mastermind is architecting event constraints..."
                : "Workhorse v1 is assembling the initial operations plan..."}
            </h2>
            <p className="mt-1 font-mono text-xs text-[#9CA3AF]">
              Structured schedule, budget breakdown, and phased checklist will
              materialize here as soon as Draft v1 completes.
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-20 animate-pulse rounded-xl border border-[#26292E] bg-[#0F1012]"
            />
          ))}
        </div>
        <div className="mt-4 space-y-2.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="h-14 animate-pulse rounded-xl border border-[#26292E] bg-[#0F1012]"
            />
          ))}
        </div>
      </section>
    );
  }

  if (!displayPlan || !input) return null;

  const safeBudget =
    input.budget > 0 && Number.isFinite(input.budget) ? input.budget : 0;
  const safeGuests =
    input.guests > 0 && Number.isFinite(input.guests) ? input.guests : 1;

  const totalSpend =
    Math.round(
      displayPlan.budget.reduce((sum, item) => {
        const amt = Number(item.amount);
        return sum + (Number.isFinite(amt) && amt >= 0 ? amt : 0);
      }, 0) * 100
    ) / 100;
  const remainingBudget = Math.round((safeBudget - totalSpend) * 100) / 100;
  const utilizationPct =
    safeBudget > 0 && Number.isFinite(totalSpend)
      ? Math.round((totalSpend / safeBudget) * 100)
      : 0;
  const barWidthPct = Math.max(0, Math.min(100, utilizationPct));
  const perGuestCost =
    input.guests > 0 && Number.isFinite(totalSpend)
      ? totalSpend / safeGuests
      : 0;
  const overBudget = totalSpend > safeBudget;

  const contingencyTotal = displayPlan.budget
    .filter(
      (b) =>
        b.priority === "contingency" ||
        b.item.toLowerCase().includes("contingency")
    )
    .reduce((sum, b) => {
      const amt = Number(b.amount);
      return sum + (Number.isFinite(amt) && amt >= 0 ? amt : 0);
    }, 0);

  const detScoreDelta =
    liveDetAudit && baselineDetAudit
      ? liveDetAudit.readinessScore - baselineDetAudit.readinessScore
      : 0;
  const hardChecksChanged = Boolean(
    liveDetAudit &&
      baselineDetAudit &&
      liveDetAudit.hardChecks.some(
        (c, idx) => c.passed !== baselineDetAudit.hardChecks[idx]?.passed
      )
  );
  const isLiveReAudited = detScoreDelta !== 0 || hardChecksChanged;

  const v1Score = auditV1?.readinessScore ?? null;
  const v2BaseScore = auditV2?.readinessScore ?? null;
  const v2Score =
    v2BaseScore !== null
      ? Math.max(25, Math.min(100, v2BaseScore + detScoreDelta))
      : null;
  const scoreDelta =
    v1Score !== null && v2Score !== null ? v2Score - v1Score : null;

  const activeHardChecks =
    liveDetAudit?.hardChecks ?? (auditV2 ?? auditV1)?.hardChecks ?? [];
  const allLiveHardChecksPassed =
    activeHardChecks.length > 0 && activeHardChecks.every((c) => c.passed);

  const completedTasks = displayPlan.checklist.filter((c) => c.completed).length;
  const totalTasks = displayPlan.checklist.length;
  const checklistPct =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const zeroTimeClashes =
    activeHardChecks.find((c) => c.name.toLowerCase().includes("schedule"))
      ?.passed ?? false;

  // Priority breakdown for stacked bar
  const priorityTotals: Record<BudgetItem["priority"], number> = {
    essential: 0,
    recommended: 0,
    contingency: 0,
  };
  for (const b of displayPlan.budget) {
    priorityTotals[b.priority] += b.amount;
  }

  const filteredChecklist = displayPlan.checklist.filter((item) => {
    if (phaseFilter !== "all" && item.phase !== phaseFilter) return false;
    if (priorityFilter !== "all" && item.priority !== priorityFilter)
      return false;
    return true;
  });

  // Map changesMade by lowercase issueId for pairing in Audit Diff
  const changeByIssueId = new Map<string, RevisionLogItem>();
  for (const ch of changesMade) {
    changeByIssueId.set(ch.issueId.trim().toLowerCase(), ch);
  }

  const v1IssueIdsLower = new Set(
    (auditV1?.issues ?? []).map((i) => i.id.trim().toLowerCase())
  );
  const matchedFixedIds = new Set<string>();
  for (const ch of changesMade) {
    const normalizedId = ch.issueId.trim().toLowerCase();
    if (v1IssueIdsLower.has(normalizedId)) {
      matchedFixedIds.add(normalizedId);
    }
  }
  const flaggedCount = auditV1?.issues.length ?? 0;
  const resolvedCount =
    auditV1 === null
      ? 0
      : matchedFixedIds.size > 0
        ? Math.min(matchedFixedIds.size, flaggedCount)
        : Math.min(changesMade.length, flaggedCount);

  const extraChanges = changesMade.filter(
    (ch) => !v1IssueIdsLower.has(ch.issueId.trim().toLowerCase())
  );

  function handleAddCustomTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTaskTitle.trim() || !input) return;
    onAddChecklistItem({
      task: newTaskTitle.trim(),
      phase: newTaskPhase,
      priority: newTaskPriority,
      owner: newTaskOwner.trim() || "Event Lead",
      dueDate: newTaskDate || input.eventDate,
    });
    setNewTaskTitle("");
  }

  const eventTitle = input.eventName?.trim() || input.eventType;

  return (
    <>
      <section className="no-print space-y-4">
        {isDraftPreview && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#FFD45C]/40 bg-[#FFD45C]/10 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-[#FFD45C]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span className="font-medium">
                Showing Draft v1 while Devil&apos;s Advocate &amp; Workhorse v2
                complete verification...
              </span>
            </div>
            <span className="font-mono text-[11px] text-[#FFD45C]">
              {activeStage}
            </span>
          </div>
        )}

        {/* Top KPI Strip */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {/* 1. Budget Health */}
          <div className="rounded-xl border border-[#26292E] bg-[#16181D] p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#9CA3AF]">
                Budget Health
              </span>
              <Wallet
                className={`h-4 w-4 ${
                  overBudget ? "text-[#FF9EB1]" : "text-[#8FD694]"
                }`}
              />
            </div>
            <div className="mt-2 font-mono text-lg font-bold text-[#F3F4F6]">
              {formatMoney(totalSpend, input.currency)}{" "}
              <span className="text-xs font-normal text-[#9CA3AF]">
                / {formatMoney(input.budget, input.currency)}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#0F1012]">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${barWidthPct}%`,
                  backgroundColor: overBudget ? "#FF9EB1" : "#8FD694",
                }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between font-mono text-[11px]">
              <span
                className={overBudget ? "text-[#FF9EB1]" : "text-[#9CA3AF]"}
              >
                {overBudget
                  ? `Over by ${formatMoney(Math.abs(remainingBudget), input.currency)}`
                  : `${formatMoney(remainingBudget, input.currency)} unspent`}
              </span>
              <span className="text-[#8FD694]">
                Res: {formatMoney(contingencyTotal, input.currency)}
              </span>
            </div>
          </div>

          {/* 2. Readiness Score */}
          <div className="rounded-xl border border-[#26292E] bg-[#16181D] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#9CA3AF]">
                Readiness Score
              </span>
              {isLiveReAudited ? (
                <span className="whitespace-nowrap rounded border border-[#FFD45C]/40 bg-[#FFD45C]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#FFD45C]">
                  Live Re-Audited
                </span>
              ) : (
                <ShieldCheck className="h-4 w-4 text-[#8FD694]" />
              )}
            </div>
            <div className="mt-2 flex flex-nowrap items-baseline gap-2">
              <span className="whitespace-nowrap font-mono text-lg font-bold text-[#F3F4F6]">
                {v2Score ?? v1Score ?? "—"}
                <span className="text-xs font-normal text-[#9CA3AF]">/100</span>
              </span>
              {scoreDelta !== null && (
                <span
                  className={`whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[10px] ${
                    scoreDelta >= 0
                      ? "bg-[#8FD694]/15 text-[#8FD694]"
                      : "bg-[#FF9EB1]/15 text-[#FF9EB1]"
                  }`}
                >
                  {scoreDelta >= 0 ? `+${scoreDelta}` : scoreDelta} pts
                </span>
              )}
            </div>
            <p className="mt-2 text-xs text-[#9CA3AF]">
              {auditV2
                ? allLiveHardChecksPassed
                  ? "All deterministic checks passed"
                  : "Deterministic check(s) failing"
                : "Auditing draft v1..."}
            </p>
          </div>

          {/* 3. Issues Caught & Fixed */}
          <div className="rounded-xl border border-[#26292E] bg-[#16181D] p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#9CA3AF]">
                Issues Caught &amp; Fixed
              </span>
              <ShieldAlert className="h-4 w-4 text-[#FF9EB1]" />
            </div>
            <div className="mt-2 font-mono text-lg font-bold text-[#F3F4F6]">
              {auditV1 ? resolvedCount : "—"}{" "}
              <span className="text-xs font-normal text-[#9CA3AF]">
                / {auditV1 ? flaggedCount : "—"} flagged
              </span>
            </div>
            <p className="mt-2 text-xs text-[#9CA3AF]">
              {auditV1
                ? `${auditV1.issues.filter((i) => i.source === "deterministic").length} math + ${auditV1.issues.filter((i) => i.source === "ai_critic").length} AI critic${
                    changesMade.length > flaggedCount
                      ? ` · ${changesMade.length} patches applied`
                      : " tickets"
                  }`
                : "Awaiting Devil's Advocate"}
            </p>
          </div>

          {/* 4. Checklist Progress */}
          <div className="rounded-xl border border-[#26292E] bg-[#16181D] p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#9CA3AF]">
                Checklist Progress
              </span>
              <CheckSquare className="h-4 w-4 text-[#FFD45C]" />
            </div>
            <div className="mt-2 font-mono text-lg font-bold text-[#F3F4F6]">
              {completedTasks}{" "}
              <span className="text-xs font-normal text-[#9CA3AF]">
                / {totalTasks} done
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#0F1012]">
              <div
                className="h-full rounded-full bg-[#FFD45C] transition-all"
                style={{ width: `${checklistPct}%` }}
              />
            </div>
            <p className="mt-1.5 font-mono text-[11px] text-[#9CA3AF]">
              {checklistPct}% complete · {input.guests} guests
            </p>
          </div>
        </div>

        {/* Workspace Tab Bar */}
        <div className="rounded-xl border border-[#26292E] bg-[#16181D]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26292E] px-4 py-2.5">
            <div
              role="tablist"
              aria-label="Workspace views"
              className="flex flex-wrap gap-1.5"
            >
              {(
                [
                  {
                    id: "schedule",
                    label: "Schedule",
                    count: displayPlan.schedule.length,
                  },
                  {
                    id: "budget",
                    label: "Budget",
                    count: displayPlan.budget.length,
                  },
                  {
                    id: "checklist",
                    label: "Checklist",
                    count: displayPlan.checklist.length,
                  },
                  {
                    id: "audit",
                    label: "Audit Diff",
                    count: auditV1?.issues.length ?? 0,
                  },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onTabChange(tab.id)}
                    className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "bg-[#1E2128] text-[#F3F4F6] border border-[#353942]"
                        : "text-[#9CA3AF] hover:bg-[#0F1012] hover:text-[#F3F4F6] border border-transparent"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="rounded bg-[#0F1012] px-1.5 py-0.5 font-mono text-[10px] text-[#9CA3AF]">
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="font-mono text-[11px] text-[#9CA3AF]">
              {eventTitle} · {input.eventDate}
            </div>
          </div>

          {/* Tab Content */}
          <div className="p-4 sm:p-5">
            {/* TAB 1: SCHEDULE */}
            {activeTab === "schedule" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#F3F4F6]">
                      Run-of-Show Timeline
                    </h3>
                    <p className="text-xs text-[#9CA3AF]">
                      Strict 24-hour chronological blocks with transition buffers
                    </p>
                  </div>
                  {zeroTimeClashes && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8FD694]/40 bg-[#8FD694]/10 px-3 py-1 font-mono text-[11px] text-[#8FD694]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Zero Time Clashes Verified
                    </span>
                  )}
                </div>

                <div className="relative space-y-3 before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-[1px] before:bg-[#26292E] sm:before:left-[126px]">
                  {displayPlan.schedule.map((block) => (
                    <div
                      key={block.id}
                      className="relative flex flex-col gap-2 pl-8 sm:flex-row sm:items-start sm:gap-6 sm:pl-0"
                    >
                      {/* Timestamp column */}
                      <div className="sm:w-[104px] sm:shrink-0 sm:text-right">
                        <div className="font-mono text-xs font-medium text-[#FFD45C]">
                          {block.startTime}–{block.endTime}
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] text-[#9CA3AF]">
                          {formatDurationMinutes(
                            block.startTime,
                            block.endTime
                          )}
                        </div>
                      </div>

                      {/* Timeline dot */}
                      <div className="absolute left-[11px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[#FF8A3D] bg-[#0F1012] sm:left-[121.5px]" />

                      {/* Block card */}
                      <div className="flex-1 rounded-xl border border-[#26292E] bg-[#0F1012] p-3.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h4 className="font-display text-sm font-semibold text-[#F3F4F6]">
                            {block.title}
                          </h4>
                          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                            <span className="inline-flex items-center gap-1 rounded border border-[#26292E] bg-[#16181D] px-2 py-0.5 text-[#F3F4F6]">
                              <User className="h-2.5 w-2.5 text-[#FF8A3D]" />
                              {block.owner}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded border border-[#26292E] bg-[#16181D] px-2 py-0.5 text-[#9CA3AF]">
                              <MapPin className="h-2.5 w-2.5 text-[#FFD45C]" />
                              {block.locationZone}
                            </span>
                            {block.bufferAfterMins > 0 && (
                              <span className="inline-flex items-center gap-1 rounded border border-[#8FD694]/30 bg-[#8FD694]/10 px-2 py-0.5 text-[#8FD694]">
                                <Clock className="h-2.5 w-2.5" />+
                                {block.bufferAfterMins}m buffer
                              </span>
                            )}
                          </div>
                        </div>
                        {block.notes && (
                          <p className="mt-1.5 text-xs leading-relaxed text-[#9CA3AF]">
                            {block.notes}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 2: BUDGET */}
            {activeTab === "budget" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#F3F4F6]">
                      Interactive Budget Allocation
                    </h3>
                    <p className="text-xs text-[#9CA3AF]">
                      Edit any amount inline to model scenarios — totals and
                      per-guest cost update live.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg border border-[#26292E] bg-[#0F1012] px-2.5 py-1 font-mono text-xs text-[#F3F4F6]">
                      {formatMoney(perGuestCost, input.currency)}
                      /guest
                    </span>
                    {isBudgetModified && (
                      <button
                        type="button"
                        onClick={onResetBudget}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#26292E] bg-[#0F1012] px-2.5 py-1 text-xs text-[#FFD45C] hover:bg-[#1E2128]"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reset to AI Plan
                      </button>
                    )}
                  </div>
                </div>

                {overBudget && (
                  <div className="flex items-center gap-2 rounded-xl border border-[#FF9EB1]/50 bg-[#FF9EB1]/10 px-4 py-2.5 text-xs text-[#FF9EB1]">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>
                      Manual edits exceed the{" "}
                      {formatMoney(input.budget, input.currency)} ceiling by{" "}
                      <strong className="font-mono">
                        {formatMoney(
                          Math.abs(remainingBudget),
                          input.currency
                        )}
                      </strong>
                      .
                    </span>
                  </div>
                )}

                {/* Stacked Bar Chart */}
                <div className="rounded-xl border border-[#26292E] bg-[#0F1012] p-4">
                  <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-[#16181D]">
                    {(
                      ["essential", "recommended", "contingency"] as const
                    ).map((priority) => {
                      const pct =
                        totalSpend > 0
                          ? (priorityTotals[priority] / totalSpend) * 100
                          : 0;
                      if (pct <= 0) return null;
                      return (
                        <div
                          key={priority}
                          style={{
                            width: `${pct}%`,
                            backgroundColor: PRIORITY_COLORS[priority],
                          }}
                          title={`${PRIORITY_LABELS[priority]}: ${Math.round(pct)}%`}
                        />
                      );
                    })}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-4 font-mono text-xs">
                    {(
                      ["essential", "recommended", "contingency"] as const
                    ).map((priority) => {
                      const amt = priorityTotals[priority];
                      const pct =
                        totalSpend > 0
                          ? Math.round((amt / totalSpend) * 100)
                          : 0;
                      return (
                        <div key={priority} className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{
                              backgroundColor: PRIORITY_COLORS[priority],
                            }}
                          />
                          <span className="text-[#9CA3AF]">
                            {PRIORITY_LABELS[priority]}:
                          </span>
                          <span className="text-[#F3F4F6]">
                            {formatMoney(amt, input.currency)} ({pct}%)
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Budget Table */}
                <div className="overflow-x-auto rounded-xl border border-[#26292E] bg-[#0F1012]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#26292E] bg-[#16181D] font-mono text-[11px] uppercase text-[#9CA3AF]">
                      <tr>
                        <th className="px-3.5 py-2.5">Category</th>
                        <th className="px-3.5 py-2.5">Line Item</th>
                        <th className="px-3.5 py-2.5">Basis</th>
                        <th className="px-3.5 py-2.5">Priority</th>
                        <th className="px-3.5 py-2.5 text-right">
                          Amount ({input.currency})
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#26292E]">
                      {displayPlan.budget.map((row) => (
                        <tr
                          key={row.id}
                          className="transition-colors hover:bg-[#16181D]/60"
                        >
                          <td className="px-3.5 py-2.5 font-medium text-[#F3F4F6]">
                            {row.category}
                          </td>
                          <td className="px-3.5 py-2.5 text-[#E5E7EB]">
                            {row.item}
                          </td>
                          <td className="px-3.5 py-2.5 text-[#9CA3AF]">
                            {row.basis}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <span
                              className="inline-block rounded-full border px-2 py-0.5 font-mono text-[10px] capitalize"
                              style={{
                                borderColor: `${PRIORITY_COLORS[row.priority]}55`,
                                backgroundColor: `${PRIORITY_COLORS[row.priority]}15`,
                                color: PRIORITY_COLORS[row.priority],
                              }}
                            >
                              {row.priority}
                            </span>
                          </td>
                          <td className="px-3.5 py-2 text-right">
                            <input
                              type="number"
                              min={0}
                              step="any"
                              aria-label={`Amount for ${row.item}`}
                              value={row.amount}
                              onChange={(e) => {
                                const parsed = Number(e.target.value);
                                onUpdateBudgetAmount(
                                  row.id,
                                  Number.isFinite(parsed) && parsed >= 0
                                    ? parsed
                                    : 0
                                );
                              }}
                              className="w-28 rounded-md border border-[#26292E] bg-[#16181D] px-2 py-1 text-right font-mono text-xs text-[#F3F4F6] focus:border-[#FF8A3D] focus:outline-none"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="border-t border-[#26292E] bg-[#16181D] font-mono text-xs">
                      <tr>
                        <td
                          colSpan={4}
                          className="px-3.5 py-2.5 font-semibold text-[#F3F4F6]"
                        >
                          Total Allocated ({utilizationPct}% of{" "}
                          {formatMoney(input.budget, input.currency)} ceiling)
                        </td>
                        <td
                          className={`px-3.5 py-2.5 text-right font-bold ${
                            overBudget ? "text-[#FF9EB1]" : "text-[#8FD694]"
                          }`}
                        >
                          {formatMoney(totalSpend, input.currency)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 3: CHECKLIST */}
            {activeTab === "checklist" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: "all", label: "All Phases" },
                        { id: "pre-event", label: "Pre-Event" },
                        { id: "day-of", label: "Day-Of" },
                        { id: "post-event", label: "Post-Event" },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={phaseFilter === p.id}
                        onClick={() => setPhaseFilter(p.id)}
                        className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
                          phaseFilter === p.id
                            ? "border-[#FFD45C] bg-[#FFD45C]/15 text-[#FFD45C]"
                            : "border-[#26292E] bg-[#0F1012] text-[#9CA3AF] hover:text-[#F3F4F6]"
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] uppercase text-[#9CA3AF]">
                      Priority:
                    </span>
                    {(["all", "high", "medium", "low"] as const).map((pr) => (
                      <button
                        key={pr}
                        type="button"
                        aria-pressed={priorityFilter === pr}
                        onClick={() => setPriorityFilter(pr)}
                        className={`rounded-md border px-2 py-0.5 font-mono text-[11px] capitalize ${
                          priorityFilter === pr
                            ? "border-[#FF8A3D] bg-[#FF8A3D]/15 text-[#FF8A3D]"
                            : "border-[#26292E] bg-[#0F1012] text-[#9CA3AF] hover:text-[#F3F4F6]"
                        }`}
                      >
                        {pr}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  {filteredChecklist.map((item) => (
                    <label
                      key={item.id}
                      className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-[#26292E] bg-[#0F1012] p-3 transition-colors hover:border-[#3A3F47] ${
                        item.completed ? "opacity-60" : ""
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={item.completed}
                          onChange={() => onToggleChecklist(item.id)}
                          className="mt-0.5 h-4 w-4 rounded border-[#26292E] bg-[#16181D] accent-[#8FD694]"
                        />
                        <div>
                          <div
                            className={`text-xs font-medium ${
                              item.completed
                                ? "line-through text-[#9CA3AF]"
                                : "text-[#F3F4F6]"
                            }`}
                          >
                            {item.task}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#9CA3AF]">
                            <span>{item.owner}</span>
                            <span>·</span>
                            <span className="uppercase">{item.phase}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 font-mono text-[10px]">
                        <span className="inline-flex items-center gap-1 rounded border border-[#26292E] bg-[#16181D] px-2 py-0.5 text-[#9CA3AF]">
                          <Calendar className="h-2.5 w-2.5" />
                          {item.dueDate}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 uppercase ${
                            item.priority === "high"
                              ? "bg-[#FF9EB1]/15 text-[#FF9EB1]"
                              : item.priority === "medium"
                                ? "bg-[#FFD45C]/15 text-[#FFD45C]"
                                : "bg-[#26292E] text-[#9CA3AF]"
                          }`}
                        >
                          {item.priority}
                        </span>
                        <button
                          type="button"
                          title="Delete task"
                          aria-label={`Delete task ${item.task}`}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onDeleteChecklistItem(item.id);
                          }}
                          className="rounded p-1 text-[#6B7280] transition-colors hover:bg-[#FF9EB1]/15 hover:text-[#FF9EB1]"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </label>
                  ))}
                  {filteredChecklist.length === 0 && (
                    <div className="rounded-xl border border-dashed border-[#26292E] p-6 text-center text-xs text-[#9CA3AF]">
                      No checklist items match the current phase/priority filter.
                    </div>
                  )}
                </div>

                {/* Add custom task inline row */}
                <form
                  onSubmit={handleAddCustomTask}
                  className="grid grid-cols-1 gap-2 rounded-xl border border-[#26292E] bg-[#0F1012] p-3 sm:grid-cols-12"
                >
                  <input
                    type="text"
                    aria-label="New custom task title"
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder="+ Add custom task..."
                    className="sm:col-span-5 rounded-lg border border-[#26292E] bg-[#16181D] px-2.5 py-1.5 text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:border-[#FF8A3D] focus:outline-none"
                  />
                  <select
                    aria-label="New custom task phase"
                    value={newTaskPhase}
                    onChange={(e) =>
                      setNewTaskPhase(e.target.value as ChecklistPhase)
                    }
                    className="sm:col-span-2 rounded-lg border border-[#26292E] bg-[#16181D] px-2 py-1.5 font-mono text-xs text-[#F3F4F6]"
                  >
                    <option value="pre-event">Pre-Event</option>
                    <option value="day-of">Day-Of</option>
                    <option value="post-event">Post-Event</option>
                  </select>
                  <select
                    aria-label="New custom task priority"
                    value={newTaskPriority}
                    onChange={(e) =>
                      setNewTaskPriority(e.target.value as ChecklistPriority)
                    }
                    className="sm:col-span-2 rounded-lg border border-[#26292E] bg-[#16181D] px-2 py-1.5 font-mono text-xs text-[#F3F4F6]"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                  <input
                    type="date"
                    aria-label="New custom task due date"
                    value={newTaskDate || input.eventDate}
                    onChange={(e) => setNewTaskDate(e.target.value)}
                    className="sm:col-span-2 rounded-lg border border-[#26292E] bg-[#16181D] px-2 py-1.5 font-mono text-[11px] text-[#F3F4F6]"
                  />
                  <button
                    type="submit"
                    aria-label="Add custom task"
                    className="sm:col-span-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#FFD45C] px-2.5 py-1.5 text-xs font-semibold text-[#0F1012] hover:bg-[#ffe082]"
                    title="Add task"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    type="text"
                    aria-label="New custom task owner"
                    value={newTaskOwner}
                    onChange={(e) => setNewTaskOwner(e.target.value)}
                    placeholder="Owner"
                    className="sm:col-span-12 rounded-lg border border-[#26292E] bg-[#16181D] px-2.5 py-1 font-mono text-[11px] text-[#9CA3AF] focus:border-[#FF8A3D] focus:outline-none"
                  />
                </form>
              </div>
            )}

            {/* TAB 4: AUDIT DIFF */}
            {activeTab === "audit" && (
              <div className="space-y-5">
                {/* Deterministic Hard-Check Grid */}
                <div>
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-base font-semibold text-[#F3F4F6]">
                        Deterministic Hard-Check Verification
                      </h3>
                      {isLiveReAudited && (
                        <span className="rounded border border-[#FFD45C]/40 bg-[#FFD45C]/10 px-2 py-0.5 font-mono text-[10px] text-[#FFD45C]">
                          Live Re-Audited
                        </span>
                      )}
                    </div>
                    {activeHardChecks.length > 0 && (
                      <span
                        className={`font-mono text-xs ${
                          allLiveHardChecksPassed
                            ? "text-[#8FD694]"
                            : "text-[#FF9EB1]"
                        }`}
                      >
                        {activeHardChecks.filter((c) => c.passed).length}/
                        {activeHardChecks.length} Passed
                      </span>
                    )}
                  </div>

                  {isLiveReAudited && liveDetAudit && liveDetAudit.issues.length > 0 && (
                    <div className="mb-3 space-y-1.5 rounded-xl border border-[#FF9EB1]/40 bg-[#FF9EB1]/10 p-3 text-xs">
                      <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FF9EB1]">
                        Live Deterministic Issues Triggered by Manual Edits
                      </div>
                      {liveDetAudit.issues.map((liveIssue) => (
                        <div key={liveIssue.id} className="text-[#F3F4F6]">
                          • <span className="font-semibold">{liveIssue.title}:</span>{" "}
                          <span className="text-[#D1D5DB]">{liveIssue.detail}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {activeHardChecks.map((check) => (
                      <div
                        key={check.name}
                        className="rounded-xl border border-[#26292E] bg-[#0F1012] p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#F3F4F6]">
                            {check.name}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${
                              check.passed
                                ? "border-[#8FD694]/40 bg-[#8FD694]/10 text-[#8FD694]"
                                : "border-[#FF9EB1]/40 bg-[#FF9EB1]/10 text-[#FF9EB1]"
                            }`}
                          >
                            {check.passed ? "PASS" : "FAIL"}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#9CA3AF]">
                          {check.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Before vs After Catch Log */}
                <div>
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-semibold text-[#F3F4F6]">
                      Devil&apos;s Advocate Catch Log → Workhorse v2 Patches
                    </h3>
                    <span className="font-mono text-xs text-[#9CA3AF]">
                      {changesMade.length} patch(es)
                    </span>
                  </div>

                  <div className="space-y-3">
                    {(auditV1?.issues ?? []).map((issue: AuditIssue) => {
                      const patch = changeByIssueId.get(
                        issue.id.trim().toLowerCase()
                      );
                      return (
                        <div
                          key={issue.id}
                          className="rounded-xl border border-[#26292E] bg-[#0F1012] p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] text-[#FF9EB1]">
                                {issue.id}
                              </span>
                              <span className="text-sm font-semibold text-[#F3F4F6]">
                                {issue.title}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 font-mono text-[10px]">
                              <span className="rounded border border-[#26292E] bg-[#16181D] px-2 py-0.5 text-[#9CA3AF]">
                                {issue.source === "deterministic"
                                  ? "Math Check"
                                  : "AI Critic"}
                              </span>
                              <span
                                className={`rounded px-2 py-0.5 uppercase ${
                                  issue.severity === "critical"
                                    ? "bg-[#FF9EB1]/15 text-[#FF9EB1]"
                                    : "bg-[#FFD45C]/15 text-[#FFD45C]"
                                }`}
                              >
                                {issue.severity}
                              </span>
                            </div>
                          </div>

                          <p className="mt-1.5 text-xs text-[#9CA3AF]">
                            {issue.detail}
                          </p>

                          {patch ? (
                            <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg border border-[#26292E] bg-[#16181D] p-3 text-xs md:grid-cols-2">
                              <div>
                                <div className="font-mono text-[10px] uppercase text-[#FF9EB1]">
                                  Before (v1)
                                </div>
                                <p className="mt-1 text-[#D1D5DB]">
                                  {patch.before}
                                </p>
                              </div>
                              <div>
                                <div className="font-mono text-[10px] uppercase text-[#8FD694]">
                                  After (v2)
                                </div>
                                <p className="mt-1 text-[#F3F4F6]">
                                  {patch.after}
                                </p>
                              </div>
                              <div className="border-t border-[#26292E] pt-2 md:col-span-2">
                                <span className="font-mono text-[10px] uppercase text-[#FFD45C]">
                                  Action:{" "}
                                </span>
                                <span className="text-[#E5E7EB]">
                                  {patch.actionTaken}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="mt-2 font-mono text-[11px] text-[#9CA3AF]">
                              Fix instruction: {issue.fixInstruction}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {extraChanges.map((patch, idx) => (
                      <div
                        key={`${patch.issueId}-${idx}`}
                        className="rounded-xl border border-[#8FD694]/35 bg-[#0F1012] p-4 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-[#8FD694]">
                            {patch.issueId} · {patch.domain}
                          </span>
                          <span className="rounded bg-[#8FD694]/15 px-2 py-0.5 font-mono text-[10px] text-[#8FD694]">
                            SAFEGUARD PATCH
                          </span>
                        </div>
                        <p className="mt-1.5 text-[#F3F4F6]">
                          {patch.actionTaken}
                        </p>
                        <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
                          <div className="text-[#9CA3AF]">
                            Before: {patch.before}
                          </div>
                          <div className="text-[#8FD694]">
                            After: {patch.after}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Dedicated Light-Mode Print Playbook (visible only when printing PDF) */}
      <section className="hidden print-only space-y-6 text-black">
        <div className="border-b border-gray-300 pb-4">
          <h1 className="font-display text-2xl font-bold">{eventTitle}</h1>
          <p className="mt-1 font-mono text-xs text-gray-600">
            Date: {input.eventDate} · Guests: {input.guests} · Budget:{" "}
            {formatMoney(totalSpend, input.currency)} /{" "}
            {formatMoney(input.budget, input.currency)} · Readiness:{" "}
            {v2Score ?? v1Score ?? "—"}/100
          </p>
          {brief && (
            <p className="mt-2 text-sm text-gray-800">{brief.planningStrategy}</p>
          )}
        </div>

        <div className="print-break-inside-avoid">
          <h2 className="font-display text-lg font-bold mb-2">
            Run-of-Show Schedule
          </h2>
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-gray-300 text-left">
                <th className="py-1.5 pr-3">Time</th>
                <th className="py-1.5 pr-3">Block</th>
                <th className="py-1.5 pr-3">Owner</th>
                <th className="py-1.5 pr-3">Zone</th>
                <th className="py-1.5">Notes</th>
              </tr>
            </thead>
            <tbody>
              {displayPlan.schedule.map((s) => (
                <tr key={s.id} className="border-b border-gray-200">
                  <td className="py-1.5 pr-3 font-mono whitespace-nowrap">
                    {s.startTime}–{s.endTime}
                  </td>
                  <td className="py-1.5 pr-3 font-medium">{s.title}</td>
                  <td className="py-1.5 pr-3">{s.owner}</td>
                  <td className="py-1.5 pr-3">{s.locationZone}</td>
                  <td className="py-1.5 text-gray-700">{s.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="print-break-inside-avoid">
          <h2 className="font-display text-lg font-bold mb-2">
            Budget Breakdown ({input.currency})
          </h2>
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-gray-300 text-left">
                <th className="py-1.5 pr-3">Category</th>
                <th className="py-1.5 pr-3">Item</th>
                <th className="py-1.5 pr-3">Priority</th>
                <th className="py-1.5 pr-3">Basis</th>
                <th className="py-1.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {displayPlan.budget.map((b) => (
                <tr key={b.id} className="border-b border-gray-200">
                  <td className="py-1.5 pr-3">{b.category}</td>
                  <td className="py-1.5 pr-3 font-medium">{b.item}</td>
                  <td className="py-1.5 pr-3">{b.priority}</td>
                  <td className="py-1.5 pr-3 text-gray-700">{b.basis}</td>
                  <td className="py-1.5 text-right font-mono">
                    {formatMoney(b.amount, input.currency)}
                  </td>
                </tr>
              ))}
              <tr className="font-bold">
                <td colSpan={4} className="py-2">
                  Total Allocated
                </td>
                <td className="py-2 text-right font-mono">
                  {formatMoney(totalSpend, input.currency)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="print-break-inside-avoid">
          <h2 className="font-display text-lg font-bold mb-2 flex items-center gap-2">
            <ListChecks className="h-4 w-4" /> Execution Checklist
          </h2>
          <ul className="space-y-1 text-xs">
            {displayPlan.checklist.map((c) => (
              <li key={c.id} className="flex justify-between border-b border-gray-100 py-1">
                <span>
                  [{c.completed ? "x" : " "}] <strong>{c.task}</strong> ({c.owner} · {c.phase})
                </span>
                <span className="font-mono text-gray-600">{c.dueDate}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
