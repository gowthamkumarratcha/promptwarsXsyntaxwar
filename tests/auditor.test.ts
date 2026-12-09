import { describe, expect, it } from "vitest";
import { parseTimeToMinutes, runDeterministicAudit } from "@/lib/auditor";
import type { EventInput, EventPlan } from "@/lib/types";

const TODAY = "2026-12-09";
const EVENT_DATE = "2026-12-25";

function makeValidInput(overrides: Partial<EventInput> = {}): EventInput {
  return {
    eventType: "Tech Workshop",
    eventName: "AI Builders Day",
    eventDate: EVENT_DATE,
    budget: 50000,
    currency: "INR",
    guests: 80,
    notes: "Campus auditorium with Wi-Fi and lunch.",
    ...overrides,
  };
}

function makeValidPlan(): EventPlan {
  return {
    schedule: [
      {
        id: "SCH-1",
        startTime: "08:00",
        endTime: "09:00",
        title: "Setup & AV Check",
        owner: "AV Lead",
        locationZone: "Main Hall",
        notes: "Test mics and projector",
        bufferAfterMins: 15,
      },
      {
        id: "SCH-2",
        startTime: "09:15",
        endTime: "10:00",
        title: "Registration & Coffee",
        owner: "Ops Desk",
        locationZone: "Lobby",
        notes: "Check-in badges",
        bufferAfterMins: 0,
      },
      {
        id: "SCH-3",
        startTime: "10:00",
        endTime: "11:30",
        title: "Keynote & Architecture",
        owner: "Lead Speaker",
        locationZone: "Main Hall",
        notes: "Opening session",
        bufferAfterMins: 15,
      },
      {
        id: "SCH-4",
        startTime: "11:45",
        endTime: "13:00",
        title: "Hands-On Lab 1",
        owner: "Mentors",
        locationZone: "Main Hall",
        notes: "Guided build",
        bufferAfterMins: 0,
      },
      {
        id: "SCH-5",
        startTime: "13:00",
        endTime: "14:00",
        title: "Lunch Break",
        owner: "Catering Lead",
        locationZone: "Dining Lawn",
        notes: "Buffet service",
        bufferAfterMins: 15,
      },
      {
        id: "SCH-6",
        startTime: "14:15",
        endTime: "16:30",
        title: "Demo Showcase & Wrap-Up",
        owner: "Host",
        locationZone: "Main Hall",
        notes: "Closing remarks and teardown",
        bufferAfterMins: 15,
      },
    ],
    budget: [
      {
        id: "BUD-1",
        category: "Venue",
        item: "Auditorium & Power Backup",
        amount: 12000,
        basis: "Full day hall + generator",
        priority: "essential",
      },
      {
        id: "BUD-2",
        category: "Catering",
        item: "Lunch & Coffee",
        amount: 20000,
        basis: "80 guests x 250 INR",
        priority: "essential",
      },
      {
        id: "BUD-3",
        category: "AV",
        item: "Sound & Projector Crew",
        amount: 7000,
        basis: "AV technician + mics",
        priority: "essential",
      },
      {
        id: "BUD-4",
        category: "Swag",
        item: "Badges & Kits",
        amount: 6000,
        basis: "80 guests x 75 INR",
        priority: "recommended",
      },
      {
        id: "BUD-5",
        category: "Contingency",
        item: "Emergency Reserve Fund",
        amount: 5000,
        basis: "10% reserve buffer",
        priority: "contingency",
      },
    ],
    checklist: Array.from({ length: 10 }, (_, idx) => ({
      id: `CHK-${idx + 1}`,
      task: `Operational task ${idx + 1}`,
      phase: idx < 5 ? "pre-event" : idx < 8 ? "day-of" : "post-event",
      dueDate: idx < 5 ? "2026-12-20" : EVENT_DATE,
      owner: "Ops Lead",
      priority: "high",
      completed: false,
    })),
  };
}

describe("runDeterministicAudit", () => {
  it("passes all 6 hard checks with readinessScore === 100 for a balanced plan", () => {
    const result = runDeterministicAudit(
      makeValidInput(),
      makeValidPlan(),
      TODAY
    );

    expect(result.hardChecks).toHaveLength(6);
    expect(result.hardChecks.every((c) => c.passed)).toBe(true);
    expect(result.issues).toHaveLength(0);
    expect(result.totalBudget).toBe(50000);
    expect(result.budgetRemaining).toBe(0);
    expect(result.readinessScore).toBe(100);
  });

  it("flags a critical Budget Ceiling issue with exact overage when sum > budget", () => {
    const plan = makeValidPlan();
    plan.budget[0].amount = 17500; // total = 55500, overage = 5500

    const result = runDeterministicAudit(makeValidInput(), plan, TODAY);

    const ceilingCheck = result.hardChecks.find(
      (c) => c.name === "Budget Ceiling"
    );
    const ceilingIssue = result.issues.find((i) => i.id === "DET-BUD-CEILING");

    expect(ceilingCheck?.passed).toBe(false);
    expect(ceilingIssue).toBeDefined();
    expect(ceilingIssue?.severity).toBe("critical");
    expect(ceilingIssue?.title).toContain("5500");
    expect(result.readinessScore).toBe(82);
  });

  it("flags warnings for under-utilization (< 80%) and missing contingency (< 5%)", () => {
    const plan = makeValidPlan();
    plan.budget = [
      {
        id: "BUD-1",
        category: "Venue",
        item: "Room",
        amount: 10000,
        basis: "Flat",
        priority: "essential",
      },
      {
        id: "BUD-2",
        category: "Food",
        item: "Snacks",
        amount: 10000,
        basis: "Flat",
        priority: "essential",
      },
      {
        id: "BUD-3",
        category: "AV",
        item: "Mic",
        amount: 5000,
        basis: "Flat",
        priority: "essential",
      },
      {
        id: "BUD-4",
        category: "Print",
        item: "Banners",
        amount: 2000,
        basis: "Flat",
        priority: "recommended",
      },
      {
        id: "BUD-5",
        category: "Ops",
        item: "Misc",
        amount: 1000,
        basis: "Flat",
        priority: "recommended",
      },
    ]; // total = 28000 (56% of 50000), contingency = 0

    const result = runDeterministicAudit(makeValidInput(), plan, TODAY);

    const underIssue = result.issues.find((i) => i.id === "DET-BUD-UNDER");
    const contIssue = result.issues.find((i) => i.id === "DET-BUD-CONTINGENCY");

    expect(underIssue?.severity).toBe("warning");
    expect(contIssue?.severity).toBe("warning");
    expect(result.readinessScore).toBe(88);
  });

  it("flags critical Schedule Timing issues for overlapping blocks and end <= start", () => {
    const plan = makeValidPlan();
    plan.schedule[1].startTime = "10:00";
    plan.schedule[1].endTime = "11:30";
    plan.schedule[2].startTime = "11:00";
    plan.schedule[2].endTime = "12:00";
    plan.schedule[3].startTime = "14:00";
    plan.schedule[3].endTime = "13:00"; // invalid interval

    const result = runDeterministicAudit(makeValidInput(), plan, TODAY);

    const scheduleCheck = result.hardChecks.find((c) =>
      c.name.includes("Schedule Timing")
    );
    const overlapIssue = result.issues.find((i) =>
      i.id.startsWith("DET-SCH-OVERLAP")
    );
    const rangeIssue = result.issues.find((i) =>
      i.id.startsWith("DET-SCH-RANGE")
    );

    expect(scheduleCheck?.passed).toBe(false);
    expect(overlapIssue?.severity).toBe("critical");
    expect(rangeIssue?.severity).toBe("critical");
    expect(parseTimeToMinutes("23:59")).toBe(1439);
    expect(parseTimeToMinutes("25:00")).toBeNull();
  });

  it("flags past-due checklist dates while allowing valid same-day events", () => {
    const plan = makeValidPlan();
    plan.checklist[0].dueDate = "2026-12-01"; // earlier than TODAY
    plan.checklist[1].dueDate = "2026-12-30"; // pre-event after EVENT_DATE

    const failing = runDeterministicAudit(makeValidInput(), plan, TODAY);
    expect(failing.issues.some((i) => i.id.startsWith("DET-CHK-PAST"))).toBe(
      true
    );
    expect(failing.issues.some((i) => i.id.startsWith("DET-CHK-AFTER"))).toBe(
      true
    );

    // Same-day event where all tasks are due TODAY === eventDate
    const sameDayInput = makeValidInput({ eventDate: TODAY });
    const sameDayPlan = makeValidPlan();
    sameDayPlan.checklist = sameDayPlan.checklist.map((item) => ({
      ...item,
      dueDate: TODAY,
    }));

    const sameDayAudit = runDeterministicAudit(sameDayInput, sameDayPlan, TODAY);
    const dateCheck = sameDayAudit.hardChecks.find(
      (c) => c.name === "Checklist Date Sanity"
    );
    expect(dateCheck?.passed).toBe(true);
  });

  it("flags completeness warnings when schedule < 6, budget < 5, or checklist < 10", () => {
    const plan = makeValidPlan();
    plan.schedule = plan.schedule.slice(0, 4);
    plan.budget = plan.budget.slice(0, 4);
    plan.checklist = plan.checklist.slice(0, 7);

    const result = runDeterministicAudit(makeValidInput(), plan, TODAY);
    const compCheck = result.hardChecks.find((c) =>
      c.name.includes("Completeness")
    );

    expect(compCheck?.passed).toBe(false);
    expect(result.issues.some((i) => i.id === "DET-COMP-SCHEDULE")).toBe(true);
    expect(result.issues.some((i) => i.id === "DET-COMP-BUDGET")).toBe(true);
    expect(result.issues.some((i) => i.id === "DET-COMP-CHECKLIST")).toBe(true);
  });
});
