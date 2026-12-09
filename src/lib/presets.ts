import type { Currency } from "./types";

export interface EventPreset {
  id: string;
  label: string;
  tagline: string;
  eventType: string;
  eventName: string;
  daysOut: number;
  budget: number;
  currency: Currency;
  guests: number;
  notes: string;
}

export const EVENT_PRESETS: EventPreset[] = [
  {
    id: "college-fest",
    label: "College Fest",
    tagline: "350 guests · Campus auditorium & lawn",
    eventType: "College Fest",
    eventName: "SyntaxFest 2026 — Tech & Cultural Showcase",
    daysOut: 25,
    budget: 150000,
    currency: "INR",
    guests: 350,
    notes:
      "Annual tech & cultural fest on campus auditorium + open lawn, need DJ, food stalls, stage AV, security",
  },
  {
    id: "tech-workshop",
    label: "Tech Workshop",
    tagline: "80 guests · Full-day hands-on AI lab",
    eventType: "Tech Workshop",
    eventName: "Applied AI Builders Workshop",
    daysOut: 14,
    budget: 35000,
    currency: "INR",
    guests: 80,
    notes:
      "Full-day hands-on AI workshop, Wi-Fi + power strips, lunch & coffee breaks, swag kits",
  },
  {
    id: "birthday-party",
    label: "Birthday Party",
    tagline: "45 guests · Evening rooftop celebration",
    eventType: "Birthday Party",
    eventName: "Rooftop Milestone Soiree",
    daysOut: 10,
    budget: 25000,
    currency: "INR",
    guests: 45,
    notes:
      "Evening rooftop celebration, dinner buffet, custom cake, photo corner, acoustic playlist",
  },
];

export function addDaysToIso(baseIso: string, days: number): string {
  if (!baseIso || !/^\d{4}-\d{2}-\d{2}$/.test(baseIso)) return "";
  const [y, m, d] = baseIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}
