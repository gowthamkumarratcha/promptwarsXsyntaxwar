"use client";

import { useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Flame,
  Hammer,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
  Users,
  Wrench,
} from "lucide-react";
import { formatMoney } from "@/lib/exportUtils";
import type {
  CrisisType,
  Currency,
  DevilsAdvocateReport,
  EventInput,
  EventPlan,
  MastermindBrief,
  PipelineStage,
  PlanMetrics,
  WorkhorseRevision,
} from "@/lib/types";

export interface WarRoomStreamState {
  activeStage: PipelineStage | null;
  completedStages: Partial<Record<PipelineStage, number>>;
  errorStage: PipelineStage | null;
  activeLabel: string;
  brief: MastermindBrief | null;
  v1Draft: { plan: EventPlan; metrics: PlanMetrics } | null;
  auditV1: DevilsAdvocateReport | null;
  v2Draft: { revision: WorkhorseRevision; metrics: PlanMetrics } | null;
  auditV2: DevilsAdvocateReport | null;
  currency: Currency;
  maxBudget: number;
  activeCrisis: EventInput["crisis"] | null;
}

interface AgentWarRoomProps {
  state: WarRoomStreamState;
  isStreaming: boolean;
  collapsedCards: Partial<Record<PipelineStage, boolean>>;
  onToggleCard: (stage: PipelineStage) => void;
  onSetAllCollapsed: (collapsed: boolean) => void;
  onJumpToAuditDiff: () => void;
  onTriggerCrisis: (type: CrisisType, customDescription?: string) => void;
}

interface StageMeta {
  id: PipelineStage;
  shortLabel: string;
  color: string;
}

const STAGES: StageMeta[] = [
  { id: "mastermind", shortLabel: "Mastermind", color: "#FF8A3D" },
  { id: "workhorse_v1", shortLabel: "Workhorse v1", color: "#FFD45C" },
  { id: "devils_advocate", shortLabel: "Devil's Adv.", color: "#FF9EB1" },
  { id: "workhorse_v2", shortLabel: "Workhorse v2", color: "#FFD45C" },
  { id: "final_audit", shortLabel: "Final Audit", color: "#8FD694" },
];

function formatDuration(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

export function AgentWarRoom({
  state,
  isStreaming,
  collapsedCards,
  onToggleCard,
  onSetAllCollapsed,
  onJumpToAuditDiff,
  onTriggerCrisis,
}: AgentWarRoomProps) {
  const [customShock, setCustomShock] = useState("");

  const hasFinishedPlan = Boolean(state.v2Draft && state.auditV2);
  const visibleStages: PipelineStage[] = [
    ...(state.brief ? (["mastermind"] as const) : []),
    ...(state.v1Draft ? (["workhorse_v1"] as const) : []),
    ...(state.auditV1 ? (["devils_advocate"] as const) : []),
    ...(state.v2Draft ? (["workhorse_v2"] as const) : []),
    ...(state.auditV2 ? (["final_audit"] as const) : []),
  ];
  const anyCollapsed = visibleStages.some((s) => Boolean(collapsedCards[s]));

  function handleCustomShockSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = customShock.trim();
    if (!trimmed || isStreaming) return;
    onTriggerCrisis("custom", trimmed);
    setCustomShock("");
  }
  const zeroClashes =
    state.auditV2?.hardChecks.find((c) =>
      c.name.toLowerCase().includes("schedule")
    )?.passed ?? false;
  const budgetPassed =
    state.auditV2?.hardChecks.find((c) =>
      c.name.toLowerCase().includes("budget ceiling")
    )?.passed ?? false;

  return (
    <aside className="no-print flex flex-col gap-4">
      {/* Crisis-Adapted Banner */}
      {state.activeCrisis && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#FF8A3D]/50 bg-[#FF8A3D]/10 px-4 py-3">
          <Flame className="mt-0.5 h-4 w-4 shrink-0 text-[#FF8A3D]" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#FF8A3D]">
                Crisis-Adapted Plan
              </span>
              <span className="rounded border border-[#FF8A3D]/40 bg-[#0F1012] px-1.5 py-0.5 font-mono text-[10px] text-[#F3F4F6]">
                {state.activeCrisis.label}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#E5E7EB]">
              {state.activeCrisis.description}
            </p>
          </div>
        </div>
      )}

      {/* 5-Stage Live Pipeline Stepper */}
      <div className="rounded-xl border border-[#26292E] bg-[#16181D] p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-[#F3F4F6]">
            Agent War Room Pipeline
          </h2>
          {state.activeLabel && isStreaming && (
            <span className="truncate font-mono text-[11px] text-[#FF8A3D]">
              {state.activeLabel}
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-5 gap-1.5">
          {STAGES.map((stage, idx) => {
            const doneMs = state.completedStages[stage.id];
            const isDone = doneMs !== undefined;
            const isActive = isStreaming && state.activeStage === stage.id;
            const isError = state.errorStage === stage.id;

            return (
              <div key={stage.id} className="flex flex-col items-center text-center">
                <div className="relative flex w-full items-center justify-center">
                  {idx > 0 && (
                    <div
                      className="absolute right-1/2 top-4 h-[1px] w-full -z-0"
                      style={{
                        backgroundColor: isDone || isActive ? stage.color : "#26292E",
                        opacity: isDone || isActive ? 0.5 : 1,
                      }}
                    />
                  )}
                  <div
                    className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border font-mono text-xs transition-all ${
                      isError
                        ? "border-[#FF9EB1] bg-[#FF9EB1]/15 text-[#FF9EB1]"
                        : isDone
                          ? "bg-[#0F1012]"
                          : isActive
                            ? "animate-pulse bg-[#0F1012]"
                            : "border-[#26292E] bg-[#0F1012] text-[#6B7280]"
                    }`}
                    style={{
                      borderColor: isError
                        ? "#FF9EB1"
                        : isDone || isActive
                          ? stage.color
                          : "#26292E",
                      color: isError
                        ? "#FF9EB1"
                        : isDone || isActive
                          ? stage.color
                          : "#6B7280",
                      boxShadow: isActive
                        ? `0 0 0 3px ${stage.color}26`
                        : undefined,
                    }}
                  >
                    {isError ? (
                      <AlertOctagon className="h-3.5 w-3.5" />
                    ) : isDone ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <span>{idx + 1}</span>
                    )}
                  </div>
                </div>
                <span
                  className={`mt-1.5 text-[10px] font-medium leading-tight ${
                    isDone || isActive ? "text-[#F3F4F6]" : "text-[#6B7280]"
                  }`}
                >
                  {stage.shortLabel}
                </span>
                <span className="mt-0.5 font-mono text-[10px] text-[#9CA3AF]">
                  {isDone
                    ? doneMs > 0
                      ? formatDuration(doneMs)
                      : "done"
                    : isActive
                      ? "live..."
                      : isError
                        ? "error"
                        : "—"}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Crisis Mode Stress-Test Bar */}
      {hasFinishedPlan && (
        <div className="rounded-xl border border-[#26292E] bg-[#16181D] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-[#FF8A3D]" />
              <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-[#F3F4F6]">
                Crisis Mode Stress-Test
              </h3>
            </div>
            <span className="font-mono text-[10px] text-[#9CA3AF]">
              Re-plans live from current plan
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={isStreaming}
              title="Emergency 20% budget cut — trim non-essential spend while protecting core experience and contingency reserve"
              onClick={() => onTriggerCrisis("budget_cut")}
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#26292E] bg-[#0F1012] px-2 py-2 text-xs font-medium text-[#F3F4F6] transition-colors hover:border-[#FF9EB1]/60 hover:bg-[#1E2128] disabled:opacity-50"
            >
              <TrendingDown className="h-3.5 w-3.5 shrink-0 text-[#FF9EB1]" />
              Budget -20%
            </button>
            <button
              type="button"
              disabled={isStreaming}
              title="Unexpected +30% RSVP surge — scale catering and check-in throughput without exceeding budget"
              onClick={() => onTriggerCrisis("guest_surge")}
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#26292E] bg-[#0F1012] px-2 py-2 text-xs font-medium text-[#F3F4F6] transition-colors hover:border-[#FFD45C]/60 hover:bg-[#1E2128] disabled:opacity-50"
            >
              <Users className="h-3.5 w-3.5 shrink-0 text-[#FFD45C]" />
              Guests +30%
            </button>
            <button
              type="button"
              disabled={isStreaming}
              title="Venue handover delayed by 1 hour — compress load-in and shift timeline with zero overlaps"
              onClick={() => onTriggerCrisis("venue_delay")}
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#26292E] bg-[#0F1012] px-2 py-2 text-xs font-medium text-[#F3F4F6] transition-colors hover:border-[#FF8A3D]/60 hover:bg-[#1E2128] disabled:opacity-50"
            >
              <Clock className="h-3.5 w-3.5 shrink-0 text-[#FF8A3D]" />
              Delay +1 hr
            </button>
          </div>

          <form
            onSubmit={handleCustomShockSubmit}
            className="mt-2.5 flex items-center gap-2"
          >
            <input
              type="text"
              aria-label="Custom crisis shock description"
              value={customShock}
              disabled={isStreaming}
              onChange={(e) => setCustomShock(e.target.value)}
              placeholder="Throw a curveball (e.g. Heavy rain forecast)..."
              className="min-w-0 flex-1 rounded-lg border border-[#26292E] bg-[#0F1012] px-2.5 py-1.5 text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:border-[#FF8A3D] focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={isStreaming || !customShock.trim()}
              className="shrink-0 whitespace-nowrap rounded-lg border border-[#FF8A3D]/50 bg-[#FF8A3D]/15 px-3 py-1.5 font-mono text-xs font-medium text-[#FF8A3D] transition-colors hover:bg-[#FF8A3D]/25 disabled:opacity-40"
            >
              Re-Plan
            </button>
          </form>
        </div>
      )}

      {/* Live Agent Feed */}
      <div className="space-y-3">
        {visibleStages.length > 0 && (
          <div className="flex items-center justify-between px-1">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#9CA3AF]">
              Live Agent Feed
            </span>
            <button
              type="button"
              onClick={() => onSetAllCollapsed(!anyCollapsed)}
              className="rounded-md border border-[#26292E] bg-[#16181D] px-2.5 py-1 font-mono text-[10px] text-[#9CA3AF] transition-colors hover:border-[#3A3F47] hover:text-[#F3F4F6]"
            >
              {anyCollapsed ? "Expand All" : "Collapse All"}
            </button>
          </div>
        )}
        {!state.brief && !isStreaming && (
          <div className="rounded-xl border border-dashed border-[#26292E] bg-[#16181D]/40 p-5 text-center">
            <p className="font-mono text-xs text-[#9CA3AF]">
              Deploy the Agent Trio to watch Mastermind, Workhorse, and
              Devil&apos;s Advocate stream their live reasoning &amp; audit loop here.
            </p>
          </div>
        )}

        {/* 1. Mastermind Card */}
        {state.brief && (
          <div className="rounded-xl border border-[#26292E] bg-[#16181D] overflow-hidden">
            <button
              type="button"
              aria-expanded={!collapsedCards.mastermind}
              onClick={() => onToggleCard("mastermind")}
              className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left hover:bg-[#1E2128]/50"
            >
              <div className="flex items-center gap-2.5">
                <BrainCircuit className="h-4 w-4 shrink-0 text-[#FF8A3D]" />
                <span className="font-display text-sm font-semibold text-[#F3F4F6]">
                  1. Mastermind Brief
                </span>
                <span className="rounded-full border border-[#FF8A3D]/40 bg-[#FF8A3D]/10 px-2 py-0.5 font-mono text-[10px] text-[#FF8A3D]">
                  Strategist
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px] text-[#9CA3AF]">
                {Boolean(state.completedStages.mastermind) && (
                  <span>{formatDuration(state.completedStages.mastermind!)}</span>
                )}
                {collapsedCards.mastermind ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </div>
            </button>

            {!collapsedCards.mastermind && (
              <div className="space-y-3 border-t border-[#26292E] p-4 text-xs">
                <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                  <span className="rounded-md border border-[#26292E] bg-[#0F1012] px-2.5 py-1 text-[#F3F4F6]">
                    {Math.max(0, state.brief.daysUntilEvent)}d until event
                  </span>
                  <span className="rounded-md border border-[#26292E] bg-[#0F1012] px-2.5 py-1 text-[#FF8A3D]">
                    {formatMoney(state.brief.budgetPerGuest, state.currency)}/guest
                  </span>
                </div>

                <p className="leading-relaxed text-[#D1D5DB]">
                  {state.brief.planningStrategy}
                </p>

                <div>
                  <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-[#9CA3AF]">
                    Hard Constraints
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {state.brief.hardConstraints.map((c, idx) => (
                      <span
                        key={idx}
                        className="rounded-md border border-[#FF8A3D]/30 bg-[#FF8A3D]/10 px-2 py-1 text-[11px] text-[#F3F4F6]"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-[#9CA3AF]">
                    Task Assignments ({state.brief.taskAssignments.length})
                  </div>
                  <div className="space-y-1.5">
                    {state.brief.taskAssignments.map((task) => (
                      <div
                        key={task.id}
                        className="rounded-lg border border-[#26292E] bg-[#0F1012] p-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[#F3F4F6]">
                            {task.title}
                          </span>
                          <span className="rounded border border-[#26292E] bg-[#16181D] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#FF8A3D]">
                            {task.track}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#9CA3AF]">
                          {task.instructions}
                        </p>
                        <p className="mt-1 font-mono text-[10px] text-[#8FD694]">
                          Target: {task.targetMetric}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2. Workhorse v1 Card */}
        {state.v1Draft && (
          <div className="rounded-xl border border-[#26292E] bg-[#16181D] overflow-hidden">
            <button
              type="button"
              aria-expanded={!collapsedCards.workhorse_v1}
              onClick={() => onToggleCard("workhorse_v1")}
              className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left hover:bg-[#1E2128]/50"
            >
              <div className="flex items-center gap-2.5">
                <Hammer className="h-4 w-4 shrink-0 text-[#FFD45C]" />
                <span className="font-display text-sm font-semibold text-[#F3F4F6]">
                  2. Workhorse Draft v1
                </span>
                <span className="rounded-full border border-[#FFD45C]/40 bg-[#FFD45C]/10 px-2 py-0.5 font-mono text-[10px] text-[#FFD45C]">
                  Executor
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px] text-[#9CA3AF]">
                {Boolean(state.completedStages.workhorse_v1) && (
                  <span>
                    {formatDuration(state.completedStages.workhorse_v1!)}
                  </span>
                )}
                {collapsedCards.workhorse_v1 ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </div>
            </button>

            {!collapsedCards.workhorse_v1 && (
              <div className="border-t border-[#26292E] p-4">
                <div className="grid grid-cols-2 gap-2 font-mono text-xs sm:grid-cols-4 lg:grid-cols-2">
                  <div className="rounded-lg border border-[#26292E] bg-[#0F1012] p-2.5">
                    <div className="text-[10px] text-[#9CA3AF]">Schedule</div>
                    <div className="mt-0.5 text-sm font-semibold text-[#F3F4F6]">
                      {state.v1Draft.metrics.scheduleCount} blocks
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#26292E] bg-[#0F1012] p-2.5">
                    <div className="text-[10px] text-[#9CA3AF]">Budget Lines</div>
                    <div className="mt-0.5 text-sm font-semibold text-[#F3F4F6]">
                      {state.v1Draft.metrics.budgetCount} items
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#26292E] bg-[#0F1012] p-2.5">
                    <div className="text-[10px] text-[#9CA3AF]">Checklist</div>
                    <div className="mt-0.5 text-sm font-semibold text-[#F3F4F6]">
                      {state.v1Draft.metrics.checklistCount} tasks
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#26292E] bg-[#0F1012] p-2.5">
                    <div className="text-[10px] text-[#9CA3AF]">v1 Total Cost</div>
                    <div
                      className={`mt-0.5 text-sm font-semibold ${
                        state.v1Draft.metrics.totalBudget > state.maxBudget
                          ? "text-[#FF9EB1]"
                          : "text-[#FFD45C]"
                      }`}
                    >
                      {formatMoney(
                        state.v1Draft.metrics.totalBudget,
                        state.currency
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3. Devil's Advocate Card */}
        {state.auditV1 && (
          <div className="rounded-xl border border-[#26292E] bg-[#16181D] overflow-hidden">
            <button
              type="button"
              aria-expanded={!collapsedCards.devils_advocate}
              onClick={() => onToggleCard("devils_advocate")}
              className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left hover:bg-[#1E2128]/50"
            >
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="h-4 w-4 shrink-0 text-[#FF9EB1]" />
                <span className="font-display text-sm font-semibold text-[#F3F4F6]">
                  3. Devil&apos;s Advocate Audit
                </span>
                <span className="rounded-full border border-[#FF9EB1]/40 bg-[#FF9EB1]/10 px-2 py-0.5 font-mono text-[10px] text-[#FF9EB1]">
                  Score {state.auditV1.readinessScore}/100
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px] text-[#9CA3AF]">
                {Boolean(state.completedStages.devils_advocate) && (
                  <span>
                    {formatDuration(state.completedStages.devils_advocate!)}
                  </span>
                )}
                {collapsedCards.devils_advocate ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </div>
            </button>

            {!collapsedCards.devils_advocate && (
              <div className="space-y-3 border-t border-[#26292E] p-4 text-xs">
                <p className="rounded-lg border border-[#FF9EB1]/25 bg-[#FF9EB1]/5 p-2.5 text-[#F3F4F6]">
                  {state.auditV1.verdict}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {state.auditV1.hardChecks.map((check) => (
                    <span
                      key={check.name}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] ${
                        check.passed
                          ? "border-[#8FD694]/35 bg-[#8FD694]/10 text-[#8FD694]"
                          : "border-[#FF9EB1]/40 bg-[#FF9EB1]/10 text-[#FF9EB1]"
                      }`}
                    >
                      {check.passed ? "PASS" : "FAIL"} · {check.name}
                    </span>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#9CA3AF]">
                    Rejection Tickets Sent Back ({state.auditV1.issues.length})
                  </div>
                  {state.auditV1.issues.map((issue) => (
                    <div
                      key={issue.id}
                      className="rounded-lg border border-[#26292E] bg-[#0F1012] p-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-medium text-[#F3F4F6]">
                          {issue.title}
                        </span>
                        <div className="flex items-center gap-1 font-mono text-[10px]">
                          <span className="rounded border border-[#26292E] bg-[#16181D] px-1.5 py-0.5 text-[#9CA3AF]">
                            {issue.source === "deterministic"
                              ? "Math Check"
                              : "AI Critic"}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 uppercase ${
                              issue.severity === "critical"
                                ? "bg-[#FF9EB1]/15 text-[#FF9EB1]"
                                : "bg-[#FFD45C]/15 text-[#FFD45C]"
                            }`}
                          >
                            <AlertTriangle className="h-2.5 w-2.5" />
                            {issue.severity}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1 text-[11px] text-[#9CA3AF]">
                        {issue.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 4. Workhorse v2 Card */}
        {state.v2Draft && (
          <div className="rounded-xl border border-[#26292E] bg-[#16181D] overflow-hidden">
            <button
              type="button"
              aria-expanded={!collapsedCards.workhorse_v2}
              onClick={() => onToggleCard("workhorse_v2")}
              className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left hover:bg-[#1E2128]/50"
            >
              <div className="flex items-center gap-2.5">
                <Wrench className="h-4 w-4 shrink-0 text-[#FFD45C]" />
                <span className="font-display text-sm font-semibold text-[#F3F4F6]">
                  4. Workhorse Patch v2
                </span>
                <span className="rounded-full border border-[#FFD45C]/40 bg-[#FFD45C]/10 px-2 py-0.5 font-mono text-[10px] text-[#FFD45C]">
                  {state.v2Draft.revision.changesMade.length} patched
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px] text-[#9CA3AF]">
                {Boolean(state.completedStages.workhorse_v2) && (
                  <span>
                    {formatDuration(state.completedStages.workhorse_v2!)}
                  </span>
                )}
                {collapsedCards.workhorse_v2 ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </div>
            </button>

            {!collapsedCards.workhorse_v2 && (
              <div className="space-y-2 border-t border-[#26292E] p-4 text-xs">
                <p className="leading-relaxed text-[#D1D5DB]">
                  {state.v2Draft.revision.summary}
                </p>
                <button
                  type="button"
                  onClick={onJumpToAuditDiff}
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-[#FFD45C] underline-offset-4 hover:underline"
                >
                  {state.v2Draft.revision.changesMade.length} defect(s) logged in
                  Audit Diff tab →
                </button>
              </div>
            )}
          </div>
        )}

        {/* 5. Final Verification Card */}
        {state.auditV2 && state.auditV1 && state.v2Draft && (
          <div className="rounded-xl border border-[#8FD694]/40 bg-[#16181D] overflow-hidden">
            <button
              type="button"
              aria-expanded={!collapsedCards.final_audit}
              onClick={() => onToggleCard("final_audit")}
              className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left hover:bg-[#1E2128]/50"
            >
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#8FD694]" />
                <span className="font-display text-sm font-semibold text-[#F3F4F6]">
                  5. Final Verification
                </span>
                <span className="rounded-full border border-[#8FD694]/40 bg-[#8FD694]/10 px-2 py-0.5 font-mono text-[10px] text-[#8FD694]">
                  {state.auditV1.readinessScore} → {state.auditV2.readinessScore}
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px] text-[#9CA3AF]">
                {Boolean(state.completedStages.final_audit) && (
                  <span>
                    {formatDuration(state.completedStages.final_audit!)}
                  </span>
                )}
                {collapsedCards.final_audit ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </div>
            </button>

            {!collapsedCards.final_audit && (
              <div className="space-y-2.5 border-t border-[#26292E] p-4 text-xs">
                <p className="text-[#D1D5DB]">{state.auditV2.verdict}</p>
                <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                  <span
                    className={`rounded-md border px-2 py-1 ${
                      zeroClashes
                        ? "border-[#8FD694]/40 bg-[#8FD694]/10 text-[#8FD694]"
                        : "border-[#FF9EB1]/40 bg-[#FF9EB1]/10 text-[#FF9EB1]"
                    }`}
                  >
                    {zeroClashes ? "0 Schedule Clashes" : "Check Schedule"}
                  </span>
                  <span
                    className={`rounded-md border px-2 py-1 ${
                      budgetPassed
                        ? "border-[#8FD694]/40 bg-[#8FD694]/10 text-[#8FD694]"
                        : "border-[#FF9EB1]/40 bg-[#FF9EB1]/10 text-[#FF9EB1]"
                    }`}
                  >
                    Budget:{" "}
                    {formatMoney(
                      state.v2Draft.metrics.totalBudget,
                      state.currency
                    )}{" "}
                    / {formatMoney(state.maxBudget, state.currency)}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
