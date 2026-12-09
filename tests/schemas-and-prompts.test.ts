import { describe, expect, it } from "vitest";
import { runDeterministicAudit } from "@/lib/auditor";
import {
  AGENT_PROMPT_CATALOG,
  buildDevilsAdvocatePrompt,
  buildMastermindPrompt,
  buildWorkhorseV1Prompt,
  buildWorkhorseV2Prompt,
} from "@/lib/prompts";
import { EVENT_PRESETS } from "@/lib/presets";
import { EventInputSchema, type EventInput, type EventPlan } from "@/lib/types";

const TODAY = "2026-12-09";

function makeSamplePlan(): EventPlan {
  return {
    schedule: [
      {
        id: "SCH-1",
        startTime: "09:00",
        endTime: "10:00",
        title: "Setup",
        owner: "Ops",
        locationZone: "Hall",
        notes: "Load-in",
        bufferAfterMins: 15,
      },
      {
        id: "SCH-2",
        startTime: "10:15",
        endTime: "11:15",
        title: "Opening",
        owner: "Host",
        locationZone: "Stage",
        notes: "Kickoff",
        bufferAfterMins: 10,
      },
      {
        id: "SCH-3",
        startTime: "11:25",
        endTime: "12:30",
        title: "Session 1",
        owner: "Speaker",
        locationZone: "Stage",
        notes: "Main talk",
        bufferAfterMins: 0,
      },
      {
        id: "SCH-4",
        startTime: "12:30",
        endTime: "13:30",
        title: "Lunch",
        owner: "Catering",
        locationZone: "Lawn",
        notes: "Buffet",
        bufferAfterMins: 15,
      },
      {
        id: "SCH-5",
        startTime: "13:45",
        endTime: "15:00",
        title: "Workshop",
        owner: "Mentors",
        locationZone: "Hall",
        notes: "Hands-on",
        bufferAfterMins: 15,
      },
      {
        id: "SCH-6",
        startTime: "15:15",
        endTime: "16:30",
        title: "Closing",
        owner: "Host",
        locationZone: "Stage",
        notes: "Teardown",
        bufferAfterMins: 0,
      },
    ],
    budget: [
      {
        id: "BUD-1",
        category: "Venue",
        item: "Hall",
        amount: 10000,
        basis: "Flat",
        priority: "essential",
      },
      {
        id: "BUD-2",
        category: "Catering",
        item: "Meals",
        amount: 12000,
        basis: "80 x 150",
        priority: "essential",
      },
      {
        id: "BUD-3",
        category: "AV",
        item: "Sound",
        amount: 5000,
        basis: "Crew",
        priority: "essential",
      },
      {
        id: "BUD-4",
        category: "Marketing",
        item: "Banners",
        amount: 4500,
        basis: "Print",
        priority: "recommended",
      },
      {
        id: "BUD-5",
        category: "Contingency",
        item: "Emergency Reserve",
        amount: 3500,
        basis: "10%",
        priority: "contingency",
      },
    ],
    checklist: Array.from({ length: 10 }, (_, idx) => ({
      id: `CHK-${idx + 1}`,
      task: `Task ${idx + 1}`,
      phase: "pre-event",
      dueDate: "2026-12-20",
      owner: "Lead",
      priority: "high",
      completed: false,
    })),
  };
}

describe("EventInputSchema and AGENT_PROMPT_CATALOG", () => {
  it("accepts all 3 starter presets and Crisis Mode payloads, and rejects invalid inputs", () => {
    for (const preset of EVENT_PRESETS) {
      const parsed = EventInputSchema.safeParse({
        eventType: preset.eventType,
        eventName: preset.eventName,
        eventDate: "2026-12-25",
        budget: preset.budget,
        currency: preset.currency,
        guests: preset.guests,
        notes: preset.notes,
      });
      expect(parsed.success).toBe(true);
    }

    const crisisParsed = EventInputSchema.safeParse({
      eventType: "College Fest",
      eventDate: "2026-12-25",
      budget: 120000,
      currency: "INR",
      guests: 350,
      crisis: {
        type: "budget_cut",
        label: "Budget Cut (-20%)",
        description: "Cut 20% non-essential costs.",
      },
      previousPlan: makeSamplePlan(),
    });
    expect(crisisParsed.success).toBe(true);

    const negativeBudget = EventInputSchema.safeParse({
      eventType: "Workshop",
      eventDate: "2026-12-25",
      budget: -500,
      currency: "USD",
      guests: 20,
    });
    expect(negativeBudget.success).toBe(false);

    const badDate = EventInputSchema.safeParse({
      eventType: "Workshop",
      eventDate: "25-12-2026",
      budget: 5000,
      currency: "USD",
      guests: 20,
    });
    expect(badDate.success).toBe(false);
  });

  it("exports all 4 agent prompt stages with non-empty prompts and contracts", () => {
    const ids = AGENT_PROMPT_CATALOG.map((item) => item.id);
    expect(ids).toEqual([
      "mastermind",
      "workhorse_v1",
      "devils_advocate",
      "workhorse_v2",
    ]);

    for (const agent of AGENT_PROMPT_CATALOG) {
      expect(agent.systemPrompt.trim().length).toBeGreaterThan(100);
      expect(agent.outputContract.trim().length).toBeGreaterThan(0);
      expect(agent.responsibilities.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("injects constraints, currency, and crisis context across all prompt builders", () => {
    const plan = makeSamplePlan();
    const input: EventInput = {
      eventType: "Tech Workshop",
      eventName: "AI Builders Day",
      eventDate: "2026-12-23",
      budget: 35000,
      currency: "INR",
      guests: 80,
      notes: "Need backup generator",
      crisis: {
        type: "custom",
        label: "Custom Shock",
        description: "Heavy rain forecast",
      },
      previousPlan: plan,
    };

    const mastermindPrompt = buildMastermindPrompt(input, TODAY);
    expect(mastermindPrompt).toContain("DAYS UNTIL EVENT (exact): 14");
    expect(mastermindPrompt).toContain("437.5 INR");
    expect(mastermindPrompt).toContain("Heavy rain forecast");

    const brief = {
      eventSummary: "80-person workshop",
      daysUntilEvent: 14,
      budgetPerGuest: 437.5,
      planningStrategy: "Keep core AV and backup power.",
      hardConstraints: [
        "Budget <= 35000 INR",
        "10% contingency",
        "30m setup buffer",
        "Rain cover",
      ],
      taskAssignments: [
        {
          id: "TASK-1",
          track: "budget" as const,
          title: "Lock catering",
          instructions: "Keep under 15k",
          targetMetric: "<= 15000 INR",
        },
        {
          id: "TASK-2",
          track: "schedule" as const,
          title: "Add AV check",
          instructions: "30m before doors",
          targetMetric: "0 overlaps",
        },
        {
          id: "TASK-3",
          track: "checklist" as const,
          title: "Rain backup",
          instructions: "Confirm tent",
          targetMetric: "Confirmed T-3d",
        },
        {
          id: "TASK-4",
          track: "checklist" as const,
          title: "Permits",
          instructions: "Campus signoff",
          targetMetric: "Signed",
        },
      ],
    };

    const workhorseV1Prompt = buildWorkhorseV1Prompt(input, brief, TODAY);
    expect(workhorseV1Prompt).toContain("STRICT BUDGET CEILING: 35000 INR");
    expect(workhorseV1Prompt).toContain("CRISIS RE-PLANNING MODE");
    expect(workhorseV1Prompt).toContain("Heavy rain forecast");

    const detAudit = runDeterministicAudit(input, plan, TODAY);
    const devilPrompt = buildDevilsAdvocatePrompt(input, plan, detAudit, TODAY);
    expect(devilPrompt).toContain("DETERMINISTIC HARD-CHECK AUDIT");
    expect(devilPrompt).toContain("WORKHORSE v1 PLAN TO AUDIT");

    const workhorseV2Prompt = buildWorkhorseV2Prompt(
      input,
      brief,
      plan,
      [
        {
          id: "AI-1",
          source: "ai_critic",
          severity: "critical",
          domain: "logistics",
          title: "Missing rain shelter",
          detail: "Open lawn lacks tenting",
          fixInstruction: "Add waterproof canopy budget line",
        },
      ],
      TODAY
    );
    expect(workhorseV2Prompt).toContain("TARGET CONTINGENCY: 8-12% of 35000 INR");
    expect(workhorseV2Prompt).toContain("Missing rain shelter");
  });
});
