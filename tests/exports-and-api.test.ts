import { describe, expect, it, vi } from "vitest";
import {
  buildBudgetCsvString,
  buildMarkdownPlaybook,
  buildScheduleIcsString,
  formatMoney,
} from "@/lib/exportUtils";
import type {
  DevilsAdvocateReport,
  EventInput,
  EventPlan,
  MastermindBrief,
  RevisionLogItem,
} from "@/lib/types";

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return {
    ...actual,
    connection: vi.fn().mockResolvedValue(undefined),
  };
});

import { GET as getHealth } from "@/app/api/health/route";
import { POST as postPlan } from "@/app/api/plan/route";

const SAMPLE_INPUT: EventInput = {
  eventType: "Tech Workshop",
  eventName: "TrioPlan Test Summit",
  eventDate: "2026-12-25",
  budget: 35000,
  currency: "INR",
  guests: 80,
  notes: "Auditorium + coffee",
};

const SAMPLE_PLAN: EventPlan = {
  schedule: [
    {
      id: "SCH-1",
      startTime: "09:00",
      endTime: "10:00",
      title: "Setup & AV",
      owner: "AV Crew",
      locationZone: "Main Hall",
      notes: "Soundcheck, lights",
      bufferAfterMins: 15,
    },
  ],
  budget: [
    {
      id: "BUD-1",
      category: "Venue",
      item: "Hall Rental",
      amount: 15000,
      basis: "Full day",
      priority: "essential",
    },
    {
      id: "BUD-2",
      category: "Contingency",
      item: "Reserve",
      amount: 3500,
      basis: "10%",
      priority: "contingency",
    },
  ],
  checklist: [
    {
      id: "CHK-1",
      task: "Lock venue contract",
      phase: "pre-event",
      dueDate: "2026-12-15",
      owner: "Event Lead",
      priority: "high",
      completed: true,
    },
  ],
};

const SAMPLE_BRIEF: MastermindBrief = {
  eventSummary: "80-person workshop",
  daysUntilEvent: 16,
  budgetPerGuest: 437.5,
  planningStrategy: "Prioritize AV reliability and catering.",
  hardConstraints: ["Max 35000 INR", "10% reserve", "15m buffers", "Wi-Fi check"],
  taskAssignments: [
    {
      id: "T1",
      track: "budget",
      title: "Budget",
      instructions: "Stay under 35k",
      targetMetric: "<= 35000",
    },
    {
      id: "T2",
      track: "schedule",
      title: "Schedule",
      instructions: "No overlap",
      targetMetric: "0 clashes",
    },
    {
      id: "T3",
      track: "checklist",
      title: "Pre-event",
      instructions: "Confirm hall",
      targetMetric: "Done",
    },
    {
      id: "T4",
      track: "checklist",
      title: "Day-of",
      instructions: "Check-in desk",
      targetMetric: "Ready",
    },
  ],
};

const SAMPLE_AUDIT: DevilsAdvocateReport = {
  passed: true,
  verdict: "Approved for execution.",
  readinessScore: 96,
  hardChecks: [
    { name: "Budget Ceiling", passed: true, detail: "Within ceiling." },
  ],
  issues: [],
};

const SAMPLE_CHANGES: RevisionLogItem[] = [
  {
    issueId: "AI-1",
    domain: "schedule",
    before: "No soundcheck",
    after: "Added 09:00-10:00 AV check",
    actionTaken: "Added dedicated AV buffer",
  },
];

describe("export utilities and API route validation", () => {
  it("formats currencies accurately", () => {
    expect(formatMoney(150000, "INR")).toBe("₹1,50,000");
    expect(formatMoney(1250.5, "USD")).toBe("$1,250.5");
    expect(formatMoney(900, "EUR")).toBe("€900");
  });

  it("generates valid .ics, .csv, and Markdown playbook strings", () => {
    const ics = buildScheduleIcsString(
      "TrioPlan Test Summit",
      "2026-12-25",
      SAMPLE_PLAN.schedule
    );
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART:20261225T090000");
    expect(ics).toContain("DTEND:20261225T100000");
    expect(ics).toContain("SUMMARY:TrioPlan Test Summit: Setup & AV");
    expect(ics).toContain("END:VCALENDAR");

    const csv = buildBudgetCsvString("INR", SAMPLE_PLAN.budget);
    expect(csv).toContain("Category,Item,Priority,Amount (INR),Basis");
    expect(csv).toContain("Venue,Hall Rental,essential,15000,Full day");
    expect(csv).toContain("TOTAL,2 line items,,18500,Total in INR");

    const md = buildMarkdownPlaybook(
      SAMPLE_INPUT,
      SAMPLE_BRIEF,
      SAMPLE_PLAN,
      SAMPLE_AUDIT,
      SAMPLE_CHANGES
    );
    expect(md).toContain("# TrioPlan Test Summit — TrioPlan Event Playbook");
    expect(md).toContain("Final Readiness Score:** 96/100 (VERIFIED)");
    expect(md).toContain("Added dedicated AV buffer");
  });

  it("returns structured health metadata from GET /api/health without leaking secrets", async () => {
    const response = await getHealth();
    const body = (await response.json()) as Record<string, unknown>;

    expect(body.status).toBe("ok");
    expect(body.service).toBe("trioplan-backend");
    expect(typeof body.geminiConfigured).toBe("boolean");
    expect(typeof body.model).toBe("string");
    expect(JSON.stringify(body)).not.toContain("GEMINI_API_KEY");
  });

  it("returns HTTP 400 on malformed JSON or invalid EventInput in POST /api/plan without calling Gemini", async () => {
    const badJsonReq = new Request("http://localhost/api/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad-json",
    });
    const badJsonRes = await postPlan(badJsonReq);
    expect(badJsonRes.status).toBe(400);

    const invalidPayloadReq = new Request("http://localhost/api/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventType: "",
        eventDate: "invalid",
        budget: -10,
        currency: "INR",
        guests: 0,
      }),
    });
    const invalidRes = await postPlan(invalidPayloadReq);
    const invalidBody = (await invalidRes.json()) as {
      error: string;
      details: unknown[];
    };
    expect(invalidRes.status).toBe(400);
    expect(invalidBody.error).toContain("Invalid EventInput");
    expect(Array.isArray(invalidBody.details)).toBe(true);
  });
});
