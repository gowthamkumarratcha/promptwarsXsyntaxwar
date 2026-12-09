"use client";

import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AlertCircle, RefreshCw, X } from "lucide-react";
import {
  AgentWarRoom,
  type WarRoomStreamState,
} from "@/components/AgentWarRoom";
import {
  EventCommandForm,
  type EventFormState,
} from "@/components/EventCommandForm";
import { HeaderBar } from "@/components/HeaderBar";
import { PlanWorkspace, type WorkspaceTab } from "@/components/PlanWorkspace";
import { PromptInspectorDrawer } from "@/components/PromptInspectorDrawer";
import {
  clearHistory,
  getHistorySnapshot,
  getServerHistorySnapshot,
  type PlanHistoryEntry,
  saveHistoryEntry,
  subscribeHistory,
  updateHistoryPlan,
} from "@/lib/historyStore";
import { addDaysToIso, EVENT_PRESETS, type EventPreset } from "@/lib/presets";
import type {
  ChecklistItem,
  CrisisType,
  EventInput,
  EventPlan,
  PipelineResult,
  PipelineSSEEvent,
  PipelineStage,
} from "@/lib/types";

const noopSubscribe = () => () => {};

const DEFAULT_DONE_COLLAPSED: Partial<Record<PipelineStage, boolean>> = {
  mastermind: true,
  workhorse_v1: true,
  devils_advocate: false,
  workhorse_v2: false,
  final_audit: false,
};

function getLocalTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function createEmptyStreamState(
  currency: EventFormState["currency"],
  maxBudget: number,
  activeCrisis: EventInput["crisis"] | null = null
): WarRoomStreamState {
  return {
    activeStage: null,
    completedStages: {},
    errorStage: null,
    activeLabel: "",
    brief: null,
    v1Draft: null,
    auditV1: null,
    v2Draft: null,
    auditV2: null,
    currency,
    maxBudget,
    activeCrisis,
  };
}

function buildStreamStateFromResult(res: PipelineResult): WarRoomStreamState {
  return {
    activeStage: null,
    completedStages: {
      mastermind: 0,
      workhorse_v1: 0,
      devils_advocate: 0,
      workhorse_v2: 0,
      final_audit: 0,
    },
    errorStage: null,
    activeLabel: "Restored from saved history",
    brief: res.brief,
    v1Draft: { plan: res.v1Plan, metrics: res.v1Metrics },
    auditV1: res.auditV1,
    v2Draft: { revision: res.v2Revision, metrics: res.v2Metrics },
    auditV2: res.auditV2,
    currency: res.input.currency,
    maxBudget: res.input.budget,
    activeCrisis: res.input.crisis ?? null,
  };
}

export default function TrioPlanWarRoomPage() {
  const todayIso = useSyncExternalStore(
    noopSubscribe,
    getLocalTodayIso,
    () => ""
  );
  const history = useSyncExternalStore(
    subscribeHistory,
    getHistorySnapshot,
    getServerHistorySnapshot
  );

  const defaultPreset = EVENT_PRESETS[0];

  const [form, setForm] = useState<EventFormState>({
    eventType: defaultPreset.eventType,
    eventName: defaultPreset.eventName,
    eventDate: "",
    budget: String(defaultPreset.budget),
    currency: defaultPreset.currency,
    guests: String(defaultPreset.guests),
    notes: defaultPreset.notes,
  });
  const [activePresetId, setActivePresetId] = useState<string | null>(
    defaultPreset.id
  );
  const [promptDrawerOpen, setPromptDrawerOpen] = useState(false);

  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [streamState, setStreamState] = useState<WarRoomStreamState>(() =>
    createEmptyStreamState(defaultPreset.currency, defaultPreset.budget)
  );
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [liveSessionEntry, setLiveSessionEntry] =
    useState<PlanHistoryEntry | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("schedule");
  const [collapsedCards, setCollapsedCards] = useState<
    Partial<Record<PipelineStage, boolean>> | null
  >(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const [lastPayload, setLastPayload] = useState<EventInput | null>(null);

  // Resolve the currently active saved/live entry cleanly across hydration
  const activeEntry: PlanHistoryEntry | null = useMemo(() => {
    if (isStreaming || activeRunId === "__streaming__") {
      return null;
    }
    if (activeRunId === null) {
      return history[0] ?? liveSessionEntry;
    }
    return (
      history.find((h) => h.id === activeRunId) ??
      (liveSessionEntry?.id === activeRunId ? liveSessionEntry : null)
    );
  }, [isStreaming, activeRunId, history, liveSessionEntry]);

  const displayedStreamState = useMemo(() => {
    if (isStreaming || activeRunId === "__streaming__" || !activeEntry) {
      return streamState;
    }
    return buildStreamStateFromResult(activeEntry.result);
  }, [isStreaming, activeRunId, activeEntry, streamState]);

  const effectiveCollapsedCards = useMemo(() => {
    if (collapsedCards !== null) return collapsedCards;
    if (activeEntry) return DEFAULT_DONE_COLLAPSED;
    return {};
  }, [collapsedCards, activeEntry]);

  const displayedResult = activeEntry?.result ?? null;
  const displayedPlan = activeEntry?.editablePlan ?? null;

  const isBudgetModified = useMemo(() => {
    if (!displayedPlan || !displayedResult) return false;
    const baseline = displayedResult.v2Revision.plan.budget;
    return displayedPlan.budget.some(
      (item, idx) => item.amount !== baseline[idx]?.amount
    );
  }, [displayedPlan, displayedResult]);

  const effectiveEventDate =
    form.eventDate || (todayIso ? addDaysToIso(todayIso, 25) : "");

  const effectiveForm: EventFormState = useMemo(
    () => ({
      ...form,
      eventDate: effectiveEventDate,
    }),
    [form, effectiveEventDate]
  );

  const runPipeline = useCallback(async (payload: EventInput) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setLastPayload(payload);

    setIsStreaming(true);
    setActiveRunId("__streaming__");
    setLiveSessionEntry(null);
    setErrorMessage(null);
    setCollapsedCards({});
    setStreamState(
      createEmptyStreamState(
        payload.currency,
        payload.budget,
        payload.crisis ?? null
      )
    );

    try {
      const response = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        let errText = `Server returned HTTP ${response.status}`;
        try {
          const errJson = (await response.json()) as { error?: string };
          if (errJson.error) errText = errJson.error;
        } catch {
          // ignore JSON parse failure on error body
        }
        throw new Error(errText);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const processChunk = (rawBlock: string) => {
        const dataLines = rawBlock
          .split("\n")
          .filter((line) => line.startsWith("data: "))
          .map((line) => line.slice(6));
        if (dataLines.length === 0) return;

        const evt = JSON.parse(dataLines.join("\n")) as PipelineSSEEvent;

        if (evt.type === "stage_start") {
          setStreamState((prev) => ({
            ...prev,
            activeStage: evt.stage,
            activeLabel: evt.label,
          }));
        } else if (evt.type === "stage_complete") {
          setStreamState((prev) => {
            const nextCompleted = {
              ...prev.completedStages,
              [evt.stage]: evt.durationMs,
            };
            if (evt.stage === "mastermind") {
              return {
                ...prev,
                completedStages: nextCompleted,
                brief: evt.data,
              };
            }
            if (evt.stage === "workhorse_v1") {
              return {
                ...prev,
                completedStages: nextCompleted,
                v1Draft: evt.data,
              };
            }
            if (evt.stage === "devils_advocate") {
              return {
                ...prev,
                completedStages: nextCompleted,
                auditV1: evt.data,
              };
            }
            if (evt.stage === "workhorse_v2") {
              return {
                ...prev,
                completedStages: nextCompleted,
                v2Draft: evt.data,
              };
            }
            return {
              ...prev,
              completedStages: nextCompleted,
              auditV2: evt.data,
            };
          });
        } else if (evt.type === "pipeline_done") {
          const runId = `run-${Date.now()}`;
          const newEntry: PlanHistoryEntry = {
            id: runId,
            savedAt: new Date().toISOString(),
            input: evt.data.input,
            result: evt.data,
            crisisLabel: evt.data.input.crisis?.label,
            editablePlan: structuredClone(evt.data.v2Revision.plan),
          };
          saveHistoryEntry(newEntry);
          setLiveSessionEntry(newEntry);
          setActiveRunId(runId);
          setStreamState((prev) => ({
            ...prev,
            activeStage: null,
            activeLabel: "Pipeline verified",
            brief: evt.data.brief,
            v1Draft: { plan: evt.data.v1Plan, metrics: evt.data.v1Metrics },
            auditV1: evt.data.auditV1,
            v2Draft: {
              revision: evt.data.v2Revision,
              metrics: evt.data.v2Metrics,
            },
            auditV2: evt.data.auditV2,
          }));
          setCollapsedCards(DEFAULT_DONE_COLLAPSED);
        } else if (evt.type === "pipeline_error") {
          setStreamState((prev) => ({
            ...prev,
            activeStage: null,
            errorStage: evt.stage ?? prev.activeStage,
          }));
          setErrorMessage(
            `${evt.stage ? `[${evt.stage}] ` : ""}${evt.error}`
          );
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const blocks = buffer.split("\n\n");
        buffer = blocks.pop() ?? "";
        for (const block of blocks) {
          if (block.trim()) {
            processChunk(block);
          }
        }
      }

      if (buffer.trim()) {
        processChunk(buffer);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setStreamState((prev) => ({
          ...prev,
          activeStage: null,
          activeLabel: "Run stopped by user",
        }));
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to run planning pipeline."
        );
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsStreaming(false);
    }
  }, []);

  function buildPayloadFromForm(targetForm: EventFormState): EventInput | null {
    const budget = Number(targetForm.budget);
    const guests = Math.round(Number(targetForm.guests));
    if (!targetForm.eventType.trim()) {
      setErrorMessage("Please enter an event type.");
      return null;
    }
    if (!targetForm.eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(targetForm.eventDate)) {
      setErrorMessage("Please select a valid event date (YYYY-MM-DD).");
      return null;
    }
    if (!Number.isFinite(budget) || budget < 500) {
      setErrorMessage("Budget must be at least 500.");
      return null;
    }
    if (!Number.isInteger(guests) || guests < 2) {
      setErrorMessage("Guest count must be at least 2.");
      return null;
    }

    return {
      eventType: targetForm.eventType.trim(),
      eventName: targetForm.eventName.trim() || undefined,
      eventDate: targetForm.eventDate,
      budget,
      currency: targetForm.currency,
      guests,
      notes: targetForm.notes.trim(),
    };
  }

  function handleFormChange(next: EventFormState) {
    setForm(next);
    setActivePresetId(null);
  }

  function applyPreset(preset: EventPreset, launchImmediately: boolean) {
    const baseDate = todayIso || getLocalTodayIso();
    const nextForm: EventFormState = {
      eventType: preset.eventType,
      eventName: preset.eventName,
      eventDate: addDaysToIso(baseDate, preset.daysOut),
      budget: String(preset.budget),
      currency: preset.currency,
      guests: String(preset.guests),
      notes: preset.notes,
    };
    setForm(nextForm);
    setActivePresetId(preset.id);

    if (launchImmediately) {
      const payload = buildPayloadFromForm(nextForm);
      if (payload) {
        void runPipeline(payload);
      }
    }
  }

  function handleSubmit() {
    const payload = buildPayloadFromForm(effectiveForm);
    if (payload) {
      void runPipeline(payload);
    }
  }

  function handleAbort() {
    abortControllerRef.current?.abort();
  }

  function handleTriggerCrisis(
    type: CrisisType,
    customDescription?: string
  ) {
    if (!displayedResult || !displayedPlan || isStreaming) return;

    const current = displayedResult.input;
    let nextBudget = current.budget;
    let nextGuests = current.guests;
    let crisis: NonNullable<EventInput["crisis"]>;

    if (type === "budget_cut") {
      nextBudget = Math.max(500, Math.round(current.budget * 0.8));
      crisis = {
        type: "budget_cut",
        label: "Budget Cut (-20%)",
        description: `Emergency 20% budget cut from ${current.budget} to ${nextBudget} ${current.currency}. Trim non-essential spend while protecting core program, safety, and contingency reserve.`,
      };
    } else if (type === "guest_surge") {
      nextGuests = Math.max(2, Math.ceil(current.guests * 1.3));
      crisis = {
        type: "guest_surge",
        label: "Guest Surge (+30%)",
        description: `Unexpected 30% RSVP surge from ${current.guests} to ${nextGuests} guests under the existing ${current.budget} ${current.currency} ceiling. Scale catering/check-in throughput without budget overflow.`,
      };
    } else if (type === "venue_delay") {
      crisis = {
        type: "venue_delay",
        label: "Venue Delay (+1 hr)",
        description:
          "Venue access delayed by +1 hour on event morning. Shift load-in/start times forward by 60 minutes, compress transitions while keeping buffers and zero overlaps.",
      };
    } else {
      const detail =
        customDescription?.trim() ||
        "Unexpected operational disruption — adapt schedule, budget, and contingency checklist to absorb the shock.";
      crisis = {
        type: "custom",
        label: "Custom Shock",
        description: detail,
      };
    }

    setForm((prev) => ({
      ...prev,
      budget: String(nextBudget),
      guests: String(nextGuests),
    }));

    void runPipeline({
      ...current,
      budget: nextBudget,
      guests: nextGuests,
      crisis,
      previousPlan: displayedPlan,
    });
  }

  function applyPlanUpdate(updater: (plan: EventPlan) => EventPlan) {
    if (!activeEntry || !displayedPlan) return;
    const nextPlan = updater(displayedPlan);
    updateHistoryPlan(activeEntry.id, nextPlan);
    setLiveSessionEntry((prev) =>
      prev && prev.id === activeEntry.id
        ? { ...prev, editablePlan: nextPlan }
        : { ...activeEntry, editablePlan: nextPlan }
    );
  }

  function handleUpdateBudgetAmount(itemId: string, nextAmount: number) {
    applyPlanUpdate((plan) => ({
      ...plan,
      budget: plan.budget.map((item) =>
        item.id === itemId ? { ...item, amount: nextAmount } : item
      ),
    }));
  }

  function handleResetBudget() {
    if (!displayedResult) return;
    applyPlanUpdate((plan) => ({
      ...plan,
      budget: structuredClone(displayedResult.v2Revision.plan.budget),
    }));
  }

  function handleToggleChecklist(itemId: string) {
    applyPlanUpdate((plan) => ({
      ...plan,
      checklist: plan.checklist.map((item) =>
        item.id === itemId ? { ...item, completed: !item.completed } : item
      ),
    }));
  }

  function handleAddChecklistItem(
    item: Omit<ChecklistItem, "id" | "completed">
  ) {
    const newItem: ChecklistItem = {
      ...item,
      id: `CHK-CUSTOM-${Date.now()}`,
      completed: false,
    };
    applyPlanUpdate((plan) => ({
      ...plan,
      checklist: [...plan.checklist, newItem],
    }));
  }

  function handleDeleteChecklistItem(itemId: string) {
    applyPlanUpdate((plan) => ({
      ...plan,
      checklist: plan.checklist.filter((item) => item.id !== itemId),
    }));
  }

  function handleSelectHistoryRun(entry: PlanHistoryEntry) {
    if (isStreaming) return;
    setActiveRunId(entry.id);
    setLiveSessionEntry(entry);
    setErrorMessage(null);
    setCollapsedCards(DEFAULT_DONE_COLLAPSED);
    setForm({
      eventType: entry.input.eventType,
      eventName: entry.input.eventName ?? "",
      eventDate: entry.input.eventDate,
      budget: String(entry.input.budget),
      currency: entry.input.currency,
      guests: String(entry.input.guests),
      notes: entry.input.notes ?? "",
    });
    setActivePresetId(null);
  }

  function handleClearHistory() {
    clearHistory();
    setLiveSessionEntry(null);
    setActiveRunId(null);
    setCollapsedCards(null);
    setErrorMessage(null);
    setStreamState(
      createEmptyStreamState(
        form.currency,
        Number(form.budget) || defaultPreset.budget
      )
    );
  }

  function handleToggleCard(stage: PipelineStage) {
    setCollapsedCards((prev) => {
      const base = prev ?? effectiveCollapsedCards;
      return { ...base, [stage]: !base[stage] };
    });
  }

  function handleSetAllCollapsed(shouldCollapse: boolean) {
    setCollapsedCards({
      mastermind: shouldCollapse,
      workhorse_v1: shouldCollapse,
      devils_advocate: shouldCollapse,
      workhorse_v2: shouldCollapse,
      final_audit: shouldCollapse,
    });
  }

  function handleJumpToAuditDiff() {
    setActiveTab("audit");
    workspaceRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  // Merge user's live edits into result for HeaderBar exports (.csv / Copy MD / Print)
  const exportResult: PipelineResult | null = useMemo(() => {
    if (!displayedResult) return null;
    if (!displayedPlan) return displayedResult;
    return {
      ...displayedResult,
      v2Revision: {
        ...displayedResult.v2Revision,
        plan: displayedPlan,
      },
    };
  }, [displayedResult, displayedPlan]);

  return (
    <div className="min-h-screen flex flex-col bg-[#0F1012] text-[#F3F4F6]">
      <HeaderBar
        hasPlan={Boolean(exportResult)}
        result={exportResult}
        history={history}
        activeRunId={activeEntry?.id ?? null}
        isStreaming={isStreaming}
        onSelectRun={handleSelectHistoryRun}
        onClearHistory={handleClearHistory}
        onOpenPromptInspector={() => setPromptDrawerOpen(true)}
      />

      <EventCommandForm
        form={effectiveForm}
        todayIso={todayIso}
        isStreaming={isStreaming}
        activeStage={displayedStreamState.activeStage}
        activePresetId={activePresetId}
        onChange={handleFormChange}
        onSelectPreset={(preset) => applyPreset(preset, false)}
        onSubmit={handleSubmit}
        onAbort={handleAbort}
      />

      {/* Error Banner */}
      {errorMessage && (
        <div className="no-print mx-auto mt-4 w-full max-w-[1480px] px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FF9EB1]/50 bg-[#FF9EB1]/10 px-4 py-3 text-xs text-[#FF9EB1]">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <div className="flex items-center gap-2">
              {lastPayload && !isStreaming && (
                <button
                  type="button"
                  onClick={() => {
                    void runPipeline(lastPayload);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#FF9EB1]/40 bg-[#0F1012] px-2.5 py-1 font-medium text-[#F3F4F6] hover:bg-[#1E2128]"
                >
                  <RefreshCw className="h-3 w-3" />
                  Retry Run
                </button>
              )}
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="rounded p-1 text-[#FF9EB1] hover:bg-[#FF9EB1]/15"
                aria-label="Dismiss error"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Split War Room */}
      <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 py-6 sm:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left Column (~36%) */}
          <div className="lg:col-span-5 xl:col-span-4">
            <AgentWarRoom
              state={displayedStreamState}
              isStreaming={isStreaming}
              collapsedCards={effectiveCollapsedCards}
              onToggleCard={handleToggleCard}
              onSetAllCollapsed={handleSetAllCollapsed}
              onJumpToAuditDiff={handleJumpToAuditDiff}
              onTriggerCrisis={handleTriggerCrisis}
            />
          </div>

          {/* Right Column (~64%) */}
          <div
            ref={workspaceRef}
            className="lg:col-span-7 xl:col-span-8 scroll-mt-20"
          >
            <PlanWorkspace
              isStreaming={isStreaming}
              activeStage={displayedStreamState.activeStage}
              activeTab={activeTab}
              onTabChange={setActiveTab}
              todayIso={todayIso}
              input={
                displayedResult?.input ??
                lastPayload ??
                buildPayloadPreview(effectiveForm)
              }
              brief={displayedStreamState.brief}
              v1Plan={displayedStreamState.v1Draft?.plan ?? null}
              baselinePlan={displayedResult?.v2Revision.plan ?? null}
              finalPlan={displayedPlan}
              isBudgetModified={isBudgetModified}
              auditV1={displayedStreamState.auditV1}
              auditV2={displayedStreamState.auditV2}
              changesMade={
                displayedResult?.v2Revision.changesMade ??
                displayedStreamState.v2Draft?.revision.changesMade ??
                []
              }
              onLaunchPreset={(preset) => applyPreset(preset, true)}
              onUpdateBudgetAmount={handleUpdateBudgetAmount}
              onResetBudget={handleResetBudget}
              onToggleChecklist={handleToggleChecklist}
              onAddChecklistItem={handleAddChecklistItem}
              onDeleteChecklistItem={handleDeleteChecklistItem}
            />
          </div>
        </div>
      </main>

      <PromptInspectorDrawer
        open={promptDrawerOpen}
        onClose={() => setPromptDrawerOpen(false)}
      />
    </div>
  );
}

function buildPayloadPreview(form: EventFormState): EventInput {
  const budget = Number(form.budget);
  const guests = Math.round(Number(form.guests));
  return {
    eventType: form.eventType || "Event",
    eventName: form.eventName || undefined,
    eventDate: form.eventDate || "2026-12-31",
    budget: Number.isFinite(budget) && budget >= 500 ? budget : 500,
    currency: form.currency,
    guests: Number.isInteger(guests) && guests >= 2 ? guests : 2,
    notes: form.notes || "",
  };
}
