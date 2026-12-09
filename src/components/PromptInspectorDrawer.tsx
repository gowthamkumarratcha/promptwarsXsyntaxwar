"use client";

import { useState } from "react";
import { Check, Copy, Terminal, X } from "lucide-react";
import { AGENT_PROMPT_CATALOG, type AgentPromptMetadata } from "@/lib/prompts";

interface PromptInspectorDrawerProps {
  open: boolean;
  onClose: () => void;
}

const AGENT_BADGE_STYLES: Record<AgentPromptMetadata["id"], string> = {
  mastermind: "border-[#FF8A3D]/40 bg-[#FF8A3D]/10 text-[#FF8A3D]",
  workhorse_v1: "border-[#FFD45C]/40 bg-[#FFD45C]/10 text-[#FFD45C]",
  devils_advocate: "border-[#FF9EB1]/40 bg-[#FF9EB1]/10 text-[#FF9EB1]",
  workhorse_v2: "border-[#8FD694]/40 bg-[#8FD694]/10 text-[#8FD694]",
};

export function PromptInspectorDrawer({
  open,
  onClose,
}: PromptInspectorDrawerProps) {
  const [selectedId, setSelectedId] =
    useState<AgentPromptMetadata["id"]>("mastermind");
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const activePrompt =
    AGENT_PROMPT_CATALOG.find((item) => item.id === selectedId) ??
    AGENT_PROMPT_CATALOG[0];

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(activePrompt.systemPrompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs">
      <div
        className="flex h-full w-full max-w-2xl flex-col border-l border-[#26292E] bg-[#16181D] shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Agent Prompt Inspector"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#26292E] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Terminal className="h-4 w-4 text-[#FF8A3D]" />
            <div>
              <h2 className="font-display text-base font-semibold text-[#F3F4F6]">
                Agent Prompt Inspector
              </h2>
              <p className="font-mono text-[11px] text-[#9CA3AF]">
                Single-source-of-truth registry from src/lib/prompts.ts
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Prompt Inspector"
            className="rounded-lg border border-[#26292E] bg-[#0F1012] p-1.5 text-[#9CA3AF] transition-colors hover:text-[#F3F4F6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Agent selector pills */}
        <div
          role="tablist"
          aria-label="Select agent prompt"
          className="flex flex-wrap gap-2 border-b border-[#26292E] bg-[#0F1012]/60 px-5 py-3"
        >
          {AGENT_PROMPT_CATALOG.map((agent) => {
            const isSelected = agent.id === activePrompt.id;
            return (
              <button
                key={agent.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedId(agent.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  isSelected
                    ? AGENT_BADGE_STYLES[agent.id]
                    : "border-[#26292E] bg-[#16181D] text-[#9CA3AF] hover:text-[#F3F4F6]"
                }`}
              >
                {agent.agentName}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#26292E] bg-[#0F1012] p-4">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-md border px-2 py-0.5 font-mono text-[11px] ${AGENT_BADGE_STYLES[activePrompt.id]}`}
                >
                  {activePrompt.agentName}
                </span>
                <span className="font-mono text-xs text-[#9CA3AF]">
                  {activePrompt.phase}
                </span>
              </div>
              <p className="mt-1.5 text-sm font-medium text-[#F3F4F6]">
                {activePrompt.role}
              </p>
            </div>
            <div className="flex items-center gap-3 font-mono text-xs text-[#9CA3AF]">
              <span>temp: {activePrompt.temperature}</span>
              <span className="rounded border border-[#26292E] bg-[#16181D] px-2 py-0.5 text-[#F3F4F6]">
                {activePrompt.outputContract}
              </span>
            </div>
          </div>

          {/* Responsibilities */}
          <div className="rounded-xl border border-[#26292E] bg-[#0F1012] p-4">
            <h3 className="font-mono text-[11px] uppercase tracking-wider text-[#9CA3AF]">
              Core Responsibilities
            </h3>
            <ul className="mt-2 space-y-1.5 text-xs text-[#F3F4F6]">
              {activePrompt.responsibilities.map((r, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF8A3D]" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* System Prompt */}
          <div className="rounded-xl border border-[#26292E] bg-[#0F1012]">
            <div className="flex items-center justify-between border-b border-[#26292E] px-4 py-2.5">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#9CA3AF]">
                System Prompt
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#26292E] bg-[#16181D] px-2.5 py-1 font-mono text-[11px] text-[#F3F4F6] hover:bg-[#1E2128]"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-[#8FD694]" />
                    <span className="text-[#8FD694]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3 text-[#9CA3AF]" />
                    Copy Prompt
                  </>
                )}
              </button>
            </div>
            <pre className="whitespace-pre-wrap p-4 font-mono text-xs leading-relaxed text-[#D1D5DB]">
              {activePrompt.systemPrompt}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
