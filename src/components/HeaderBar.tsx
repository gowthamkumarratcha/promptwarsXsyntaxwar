"use client";

import { useState } from "react";
import {
  CalendarPlus,
  Check,
  Copy,
  FileSpreadsheet,
  Printer,
  Terminal,
  Zap,
} from "lucide-react";
import {
  buildMarkdownPlaybook,
  downloadBudgetCsv,
  downloadScheduleIcs,
} from "@/lib/exportUtils";
import type { PipelineResult } from "@/lib/types";

interface HeaderBarProps {
  hasPlan: boolean;
  result: PipelineResult | null;
  onOpenPromptInspector: () => void;
}

export function HeaderBar({
  hasPlan,
  result,
  onOpenPromptInspector,
}: HeaderBarProps) {
  const [copiedMd, setCopiedMd] = useState(false);

  const eventTitle =
    result?.input.eventName?.trim() || result?.input.eventType || "TrioPlan Event";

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
