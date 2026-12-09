"use client";

import { useEffect, useRef, useState } from "react";
import {
  CalendarPlus,
  Check,
  ChevronDown,
  Copy,
  FileSpreadsheet,
  History,
  Printer,
  Terminal,
  Trash2,
  Zap,
} from "lucide-react";
import {
  buildMarkdownPlaybook,
  downloadBudgetCsv,
  downloadScheduleIcs,
} from "@/lib/exportUtils";
import type { PlanHistoryEntry } from "@/lib/historyStore";
import type { PipelineResult } from "@/lib/types";

interface HeaderBarProps {
  hasPlan: boolean;
  result: PipelineResult | null;
  history: PlanHistoryEntry[];
  activeRunId: string | null;
  isStreaming: boolean;
  onSelectRun: (entry: PlanHistoryEntry) => void;
  onClearHistory: () => void;
  onOpenPromptInspector: () => void;
}

function formatSavedTime(iso: string): string {
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return "";
    return dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export function HeaderBar({
  hasPlan,
  result,
  history,
  activeRunId,
  isStreaming,
  onSelectRun,
  onClearHistory,
  onOpenPromptInspector,
}: HeaderBarProps) {
  const [copiedMd, setCopiedMd] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setHistoryOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const eventTitle =
    result?.input.eventName?.trim() || result?.input.eventType || "TrioPlan Event";

  const activeHistoryEntry =
    history.find((h) => h.id === activeRunId) ?? null;

  async function handleCopyMarkdown() {
    if (!result) return;
    const md = buildMarkdownPlaybook(
      result.input,
      result.brief,
      result.v2Revision.plan,
      result.auditV2,
      result.v2Revision.changesMade
    );
    try {
      await navigator.clipboard.writeText(md);
      setCopiedMd(true);
      window.setTimeout(() => setCopiedMd(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  }

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[#26292E] bg-[#0F1012]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#26292E] bg-[#16181D]">
            <Zap className="h-4 w-4 text-[#FF8A3D]" />
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-display text-xl font-bold tracking-tight text-[#F3F4F6]">
              TrioPlan
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#26292E] bg-[#16181D] px-2.5 py-0.5 font-mono text-[11px] text-[#9CA3AF]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#8FD694]" />
              3-Agent Pipeline · Hybrid Math + AI Audit
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Persistent Recent Runs Version Switcher */}
          {history.length > 0 && (
            <div ref={dropdownRef} className="relative">
              <button
                type="button"
                disabled={isStreaming}
                aria-haspopup="menu"
                aria-expanded={historyOpen}
                aria-label="Toggle saved plan history menu"
                onClick={() => setHistoryOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-lg border border-[#26292E] bg-[#16181D] px-2.5 py-1.5 text-xs text-[#F3F4F6] transition-colors hover:border-[#3A3F47] hover:bg-[#1E2128] disabled:opacity-50"
              >
                <History className="h-3.5 w-3.5 text-[#FFD45C]" />
                <span className="font-mono text-[11px]">
                  Recent ({history.length})
                </span>
                {activeHistoryEntry && (
                  <span
                    className={`hidden sm:inline-block rounded px-1.5 py-0.5 font-mono text-[10px] ${
                      activeHistoryEntry.crisisLabel
                        ? "bg-[#FF8A3D]/15 text-[#FF8A3D]"
                        : "bg-[#8FD694]/15 text-[#8FD694]"
                    }`}
                  >
                    {activeHistoryEntry.crisisLabel ? "Crisis" : "Original"}
                  </span>
                )}
                <ChevronDown className="h-3.5 w-3.5 text-[#9CA3AF]" />
              </button>

              {historyOpen && (
                <div
                  role="menu"
                  aria-label="Saved Plan Versions"
                  className="absolute right-0 mt-2 w-80 rounded-xl border border-[#26292E] bg-[#16181D] p-2 shadow-2xl z-50"
                >
                  <div className="flex items-center justify-between px-2 py-1.5 border-b border-[#26292E]">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#9CA3AF]">
                      Saved Plan Versions (Last 5)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setHistoryOpen(false);
                        onClearHistory();
                      }}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] text-[#FF9EB1] hover:bg-[#FF9EB1]/10"
                    >
                      <Trash2 className="h-3 w-3" />
                      Clear History
                    </button>
                  </div>

                  <div className="mt-1.5 max-h-72 space-y-1 overflow-y-auto">
                    {history.map((entry) => {
                      const isActive = entry.id === activeRunId;
                      const label =
                        entry.input.eventName?.trim() || entry.input.eventType;
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            onSelectRun(entry);
                            setHistoryOpen(false);
                          }}
                          className={`w-full rounded-lg border px-2.5 py-2 text-left transition-colors ${
                            isActive
                              ? "border-[#FF8A3D]/60 bg-[#FF8A3D]/10"
                              : "border-transparent bg-[#0F1012]/70 hover:border-[#26292E] hover:bg-[#1E2128]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-medium text-[#F3F4F6]">
                              {label}
                            </span>
                            <span className="shrink-0 font-mono text-[10px] text-[#8FD694]">
                              {entry.result.auditV2.readinessScore}/100
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between gap-2 font-mono text-[10px]">
                            <span
                              className={`rounded px-1.5 py-0.5 ${
                                entry.crisisLabel
                                  ? "bg-[#FF8A3D]/15 text-[#FF8A3D]"
                                  : "bg-[#8FD694]/15 text-[#8FD694]"
                              }`}
                            >
                              {entry.crisisLabel
                                ? `Crisis: ${entry.crisisLabel}`
                                : "Original Plan"}
                            </span>
                            <span className="text-[#9CA3AF]">
                              {formatSavedTime(entry.savedAt)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {hasPlan && result && (
            <div className="flex flex-wrap items-center gap-1.5 border-r border-[#26292E] pr-2.5 mr-0.5">
              <button
                type="button"
                onClick={() =>
                  downloadScheduleIcs(
                    eventTitle,
                    result.input.eventDate,
                    result.v2Revision.plan.schedule
                  )
                }
                title="Download schedule as .ics calendar file"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#26292E] bg-[#16181D] px-2.5 py-1.5 font-mono text-xs text-[#F3F4F6] transition-colors hover:border-[#3A3F47] hover:bg-[#1E2128]"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-[#FFD45C]" />
                .ics
              </button>

              <button
                type="button"
                onClick={() =>
                  downloadBudgetCsv(
                    eventTitle,
                    result.input.currency,
                    result.v2Revision.plan.budget
                  )
                }
                title="Download budget as .csv spreadsheet"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#26292E] bg-[#16181D] px-2.5 py-1.5 font-mono text-xs text-[#F3F4F6] transition-colors hover:border-[#3A3F47] hover:bg-[#1E2128]"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#8FD694]" />
                .csv
              </button>

              <button
                type="button"
                onClick={handleCopyMarkdown}
                title="Copy full Markdown playbook to clipboard"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#26292E] bg-[#16181D] px-2.5 py-1.5 font-mono text-xs text-[#F3F4F6] transition-colors hover:border-[#3A3F47] hover:bg-[#1E2128]"
              >
                {copiedMd ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#8FD694]" />
                    <span className="text-[#8FD694]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-[#9CA3AF]" />
                    Copy MD
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                title="Print clean PDF playbook"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#26292E] bg-[#16181D] px-2.5 py-1.5 font-mono text-xs text-[#F3F4F6] transition-colors hover:border-[#3A3F47] hover:bg-[#1E2128]"
              >
                <Printer className="h-3.5 w-3.5 text-[#FF9EB1]" />
                Print PDF
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenPromptInspector}
            className="inline-flex items-center gap-2 rounded-lg border border-[#26292E] bg-[#16181D] px-3 py-1.5 text-xs font-medium text-[#F3F4F6] transition-colors hover:border-[#FF8A3D]/60 hover:bg-[#1E2128]"
          >
            <Terminal className="h-3.5 w-3.5 text-[#FF8A3D]" />
            Prompt Inspector
          </button>
        </div>
      </div>
    </header>
  );
}
