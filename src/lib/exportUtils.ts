import type {
  BudgetItem,
  ChecklistItem,
  Currency,
  DevilsAdvocateReport,
  EventInput,
  EventPlan,
  MastermindBrief,
  RevisionLogItem,
  ScheduleItem,
} from "./types";

export function formatMoney(amount: number, currency: Currency): string {
  const symbol = currency === "INR" ? "₹" : currency === "USD" ? "$" : "€";
  const locale = currency === "INR" ? "en-IN" : "en-US";
  const formatted = new Intl.NumberFormat(locale, {
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
  return `${symbol}${formatted}`;
}

export function slugifyFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "trioplan-event"
  );
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function toIcsDateTime(eventDate: string, time24h: string): string {
  const datePart = eventDate.replace(/-/g, "");
  const [hh = "09", mm = "00"] = time24h.split(":");
  return `${datePart}T${hh.padStart(2, "0")}${mm.padStart(2, "0")}00`;
}

function triggerFileDownload(
  content: string,
  filename: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Builds an RFC 5545 iCalendar (.ics) string for all schedule blocks.
 */
export function buildScheduleIcsString(
  eventName: string,
  eventDate: string,
  schedule: ScheduleItem[]
): string {
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z$/, "Z");

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//TrioPlan//Multi-Agent Event Planner//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeIcsText(eventName)}`,
  ];

  for (const item of schedule) {
    const dtStart = toIcsDateTime(eventDate, item.startTime);
    const dtEnd = toIcsDateTime(eventDate, item.endTime);
    const desc = [
      `Owner: ${item.owner}`,
      `Buffer after: ${item.bufferAfterMins} mins`,
      item.notes ? `Notes: ${item.notes}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    lines.push(
      "BEGIN:VEVENT",
      `UID:${item.id}-${dtStart}@trioplan.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${escapeIcsText(`${eventName}: ${item.title}`)}`,
      `LOCATION:${escapeIcsText(item.locationZone)}`,
      `DESCRIPTION:${escapeIcsText(desc)}`,
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function downloadScheduleIcs(
  eventName: string,
  eventDate: string,
  schedule: ScheduleItem[]
): void {
  triggerFileDownload(
    buildScheduleIcsString(eventName, eventDate, schedule),
    `${slugifyFilename(eventName)}-schedule.ics`,
    "text/calendar;charset=utf-8"
  );
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Builds a CSV spreadsheet string of itemized budget lines plus a TOTAL row.
 */
export function buildBudgetCsvString(
  currency: Currency,
  budget: BudgetItem[]
): string {
  const total = budget.reduce((sum, item) => sum + item.amount, 0);
  const rows: string[] = [
    ["Category", "Item", "Priority", `Amount (${currency})`, "Basis"].join(","),
    ...budget.map((item) =>
      [
        escapeCsvCell(item.category),
        escapeCsvCell(item.item),
        escapeCsvCell(item.priority),
        escapeCsvCell(item.amount),
        escapeCsvCell(item.basis),
      ].join(",")
    ),
    [
      escapeCsvCell("TOTAL"),
      escapeCsvCell(`${budget.length} line items`),
      escapeCsvCell(""),
      escapeCsvCell(Math.round(total * 100) / 100),
      escapeCsvCell(`Total in ${currency}`),
    ].join(","),
  ];

  return rows.join("\r\n");
}

export function downloadBudgetCsv(
  eventName: string,
  currency: Currency,
  budget: BudgetItem[]
): void {
  triggerFileDownload(
    buildBudgetCsvString(currency, budget),
    `${slugifyFilename(eventName)}-budget.csv`,
    "text/csv;charset=utf-8"
  );
}

export function buildMarkdownPlaybook(
  input: EventInput,
  brief: MastermindBrief,
  plan: EventPlan,
  auditV2: DevilsAdvocateReport,
  changesMade: RevisionLogItem[]
): string {
  const title = input.eventName?.trim() || input.eventType;
  const totalBudget = plan.budget.reduce((sum, b) => sum + b.amount, 0);

  const scheduleRows = plan.schedule
    .map(
      (s) =>
        `| ${s.startTime}–${s.endTime} | ${s.title} | ${s.owner} | ${s.locationZone} | +${s.bufferAfterMins}m | ${s.notes} |`
    )
    .join("\n");

  const budgetRows = plan.budget
    .map(
      (b) =>
        `| ${b.category} | ${b.item} | ${b.priority} | ${formatMoney(b.amount, input.currency)} | ${b.basis} |`
    )
    .join("\n");

  const renderPhase = (phase: ChecklistItem["phase"], label: string) => {
    const items = plan.checklist.filter((c) => c.phase === phase);
    if (items.length === 0) return "";
    return [
      `### ${label}`,
      ...items.map(
        (c) =>
          `- [${c.completed ? "x" : " "}] **${c.task}** — ${c.owner} (Due: \`${c.dueDate}\`, Priority: ${c.priority})`
      ),
      "",
    ].join("\n");
  };

  const diffRows = changesMade
    .map(
      (d) =>
        `- **${d.issueId}** (${d.domain}): ${d.actionTaken}\n  - Before: ${d.before}\n  - After: ${d.after}`
    )
    .join("\n");

  return [
    `# ${title} — TrioPlan Event Playbook`,
    "",
    `- **Event Type:** ${input.eventType}`,
    `- **Date:** ${input.eventDate} (${brief.daysUntilEvent} days out)`,
    `- **Guests:** ${input.guests}`,
    `- **Budget:** ${formatMoney(totalBudget, input.currency)} / ${formatMoney(input.budget, input.currency)} (${formatMoney(totalBudget / input.guests, input.currency)}/guest)`,
    `- **Final Readiness Score:** ${auditV2.readinessScore}/100 (${auditV2.passed ? "VERIFIED" : "REVIEW"})`,
    input.crisis ? `- **Crisis Mode Adapted:** ${input.crisis.label} — ${input.crisis.description}` : "",
    "",
    "## Mastermind Strategy & Constraints",
    brief.planningStrategy,
    "",
    ...brief.hardConstraints.map((c) => `- ${c}`),
    "",
    "## Run-of-Show Schedule",
    "| Time | Block | Owner | Zone | Buffer | Notes |",
    "| --- | --- | --- | --- | --- | --- |",
    scheduleRows,
    "",
    "## Budget Allocation",
    "| Category | Item | Priority | Amount | Basis |",
    "| --- | --- | --- | --- | --- |",
    budgetRows,
    `| **TOTAL** | | | **${formatMoney(totalBudget, input.currency)}** | |`,
    "",
    "## Execution Checklist",
    renderPhase("pre-event", "Pre-Event"),
    renderPhase("day-of", "Day-Of"),
    renderPhase("post-event", "Post-Event"),
    "## Devil's Advocate Audit & Workhorse v2 Patches",
    `> ${auditV2.verdict}`,
    "",
    diffRows || "- No post-draft patches logged.",
  ]
    .filter((line) => line !== undefined)
    .join("\n");
}
