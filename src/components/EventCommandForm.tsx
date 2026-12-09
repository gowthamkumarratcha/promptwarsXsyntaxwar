"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Play,
  SlidersHorizontal,
  Sparkles,
  Square,
  Users,
  Calendar,
  Wallet,
} from "lucide-react";
import { EVENT_PRESETS, type EventPreset } from "@/lib/presets";
import type { Currency, PipelineStage } from "@/lib/types";

export interface EventFormState {
  eventType: string;
  eventName: string;
  eventDate: string;
  budget: string;
  currency: Currency;
  guests: string;
  notes: string;
}

interface EventCommandFormProps {
  form: EventFormState;
  todayIso: string;
  isStreaming: boolean;
  activeStage: PipelineStage | null;
  activePresetId: string | null;
  onChange: (next: EventFormState) => void;
  onSelectPreset: (preset: EventPreset) => void;
  onSubmit: () => void;
  onAbort: () => void;
}

const STAGE_LABEL: Record<PipelineStage, string> = {
  mastermind: "Mastermind",
  workhorse_v1: "Workhorse v1",
  devils_advocate: "Devil's Advocate",
  workhorse_v2: "Workhorse v2",
  final_audit: "Final Audit",
};

const QUICK_TYPES = [
  "College Fest",
  "Tech Workshop",
  "Birthday Party",
  "Hackathon",
  "Product Launch",
  "Offsite Retreat",
];

export function EventCommandForm({
  form,
  todayIso,
  isStreaming,
  activeStage,
  activePresetId,
  onChange,
  onSelectPreset,
  onSubmit,
  onAbort,
}: EventCommandFormProps) {
  const [showOptional, setShowOptional] = useState(true);

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isStreaming) {
      onSubmit();
    }
  }

  return (
    <section className="no-print border-b border-[#26292E] bg-[#16181D]/70">
      <div className="mx-auto max-w-[1480px] px-4 py-4 sm:px-6">
        <form onSubmit={handleFormSubmit} className="space-y-3">
          {/* Top row: Preset pills + Optional toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#9CA3AF]">
                <Sparkles className="h-3.5 w-3.5 text-[#FF8A3D]" />
                Presets:
              </span>
              {EVENT_PRESETS.map((preset) => {
                const selected = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={isStreaming}
                    aria-pressed={selected}
                    onClick={() => onSelectPreset(preset)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${
                      selected
                        ? "border-[#FF8A3D] bg-[#FF8A3D]/15 text-[#FF8A3D]"
                        : "border-[#26292E] bg-[#0F1012] text-[#F3F4F6] hover:border-[#3B4048] hover:bg-[#1E2128]"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-expanded={showOptional}
              onClick={() => setShowOptional((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#26292E] bg-[#0F1012] px-2.5 py-1 text-xs text-[#9CA3AF] transition-colors hover:text-[#F3F4F6]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Event Title &amp; Constraints
              {showOptional ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {/* Core input grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
            {/* Event Type */}
            <div className="lg:col-span-3">
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-[#9CA3AF]">
                Event Type
              </label>
              <input
                type="text"
                required
                list="trioplan-event-types"
                value={form.eventType}
                disabled={isStreaming}
                onChange={(e) =>
                  onChange({ ...form, eventType: e.target.value })
                }
                placeholder="e.g. College Fest, Tech Workshop"
                className="w-full rounded-lg border border-[#26292E] bg-[#0F1012] px-3 py-2 text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:border-[#FF8A3D] focus:outline-none disabled:opacity-60"
              />
              <datalist id="trioplan-event-types">
                {QUICK_TYPES.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>

            {/* Event Date */}
            <div className="lg:col-span-2">
              <label className="mb-1 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#9CA3AF]">
                <Calendar className="h-3 w-3 text-[#9CA3AF]" />
                Event Date
              </label>
              <input
                type="date"
                required
                min={todayIso || undefined}
                value={form.eventDate}
                disabled={isStreaming}
                onChange={(e) =>
                  onChange({ ...form, eventDate: e.target.value })
                }
                className="w-full rounded-lg border border-[#26292E] bg-[#0F1012] px-3 py-2 font-mono text-sm text-[#F3F4F6] focus:border-[#FF8A3D] focus:outline-none disabled:opacity-60"
              />
            </div>

            {/* Budget + Currency */}
            <div className="lg:col-span-3">
              <label className="mb-1 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#9CA3AF]">
                <Wallet className="h-3 w-3 text-[#9CA3AF]" />
                Total Budget
              </label>
              <div className="flex">
                <select
                  aria-label="Budget currency"
                  value={form.currency}
                  disabled={isStreaming}
                  onChange={(e) =>
                    onChange({
                      ...form,
                      currency: e.target.value as Currency,
                    })
                  }
                  className="rounded-l-lg border border-r-0 border-[#26292E] bg-[#1E2128] px-2.5 py-2 font-mono text-xs text-[#F3F4F6] focus:border-[#FF8A3D] focus:outline-none disabled:opacity-60"
                >
                  <option value="INR">INR ₹</option>
                  <option value="USD">USD $</option>
                  <option value="EUR">EUR €</option>
                </select>
                <input
                  type="number"
                  required
                  min={500}
                  step="any"
                  value={form.budget}
                  disabled={isStreaming}
                  onChange={(e) =>
                    onChange({ ...form, budget: e.target.value })
                  }
                  placeholder="150000"
                  className="w-full rounded-r-lg border border-[#26292E] bg-[#0F1012] px-3 py-2 font-mono text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:border-[#FF8A3D] focus:outline-none disabled:opacity-60"
                />
              </div>
            </div>

            {/* Guest Count */}
            <div className="lg:col-span-2">
              <label className="mb-1 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#9CA3AF]">
                <Users className="h-3 w-3 text-[#9CA3AF]" />
                Guests
              </label>
              <input
                type="number"
                required
                min={2}
                step={1}
                value={form.guests}
                disabled={isStreaming}
                onChange={(e) => onChange({ ...form, guests: e.target.value })}
                placeholder="350"
                className="w-full rounded-lg border border-[#26292E] bg-[#0F1012] px-3 py-2 font-mono text-sm text-[#F3F4F6] placeholder-[#6B7280] focus:border-[#FF8A3D] focus:outline-none disabled:opacity-60"
              />
            </div>

            {/* Primary CTA */}
            <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-2">
              {isStreaming ? (
                <>
                  <button
                    type="button"
                    disabled
                    className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-[#FF8A3D]/40 bg-[#FF8A3D]/15 px-3 py-2 text-sm font-semibold text-[#FF8A3D]"
                  >
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="truncate font-mono text-xs">
                      {activeStage ? STAGE_LABEL[activeStage] : "Running..."}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onAbort}
                    title="Cancel active run"
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#FF9EB1]/40 bg-[#FF9EB1]/10 px-3 py-2 text-xs font-medium text-[#FF9EB1] transition-colors hover:bg-[#FF9EB1]/20"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    Stop
                  </button>
                </>
              ) : (
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#FF8A3D] px-4 py-2 text-sm font-semibold text-[#0F1012] transition-colors hover:bg-[#ff9c5c]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Deploy Agent Trio
                </button>
              )}
            </div>
          </div>

          {/* Optional event name + constraints */}
          {showOptional && (
            <div className="grid grid-cols-1 gap-3 pt-1 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <input
                  type="text"
                  aria-label="Optional event title"
                  value={form.eventName}
                  disabled={isStreaming}
                  onChange={(e) =>
                    onChange({ ...form, eventName: e.target.value })
                  }
                  placeholder="Optional event title (e.g. SyntaxFest 2026)"
                  className="w-full rounded-lg border border-[#26292E] bg-[#0F1012] px-3 py-1.5 text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:border-[#FF8A3D] focus:outline-none disabled:opacity-60"
                />
              </div>
              <div className="lg:col-span-8">
                <input
                  type="text"
                  aria-label="Venue constraints and special requests"
                  value={form.notes}
                  disabled={isStreaming}
                  onChange={(e) => onChange({ ...form, notes: e.target.value })}
                  placeholder="Venue constraints, AV needs, dietary notes, or special requests..."
                  className="w-full rounded-lg border border-[#26292E] bg-[#0F1012] px-3 py-1.5 text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:border-[#FF8A3D] focus:outline-none disabled:opacity-60"
                />
              </div>
            </div>
          )}
        </form>
      </div>
    </section>
  );
}
