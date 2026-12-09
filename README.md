# TrioPlan — Multi-Agent Event Planning War Room

Built for **PromptWars x Syntax Squad** by **Hack2skill**.

- **Live Deployed App:** https://promptwars-xsyntaxwar-be98zikf7-ratcha-gowtham-kumars-projects.vercel.app/
- **GitHub Repository:** https://github.com/gowthamkumarratcha/promptwarsXsyntaxwar
- **Full Prompt Archive:** [`./PROMPTS.md`](./PROMPTS.md)

---

## The Problem: Why Single-LLM Event Planners Fail

Asking a single LLM prompt to "plan a 350-person college fest for ₹1,50,000" consistently breaks in real-world execution:
1. **Broken Arithmetic:** Line items silently sum above the user's budget ceiling, or forget a contingency reserve altogether.
2. **Time Clashes & Missing Buffers:** Schedule blocks overlap (`14:00–15:30` followed by `15:00–16:00`) or omit soundcheck, registration queues, and teardown buffers.
3. **Operational Blind Spots:** Single-pass outputs miss power backup, weather plans, vendor deposit deadlines, and realistic per-guest catering rates—and give you **zero audit trail** showing what was checked.

**TrioPlan** replaces single-shot generation with an observable **Mastermind → Workhorse v1 → Devil's Advocate → Workhorse v2 → Final Audit** pipeline combining **LLM adversarial reasoning** with **deterministic TypeScript verification**.

---

## Architecture & 5-Stage Pipeline

Every run streams live over **Server-Sent Events (`POST /api/plan`)** across five distinct stages:

```mermaid
flowchart LR
    U["Event Input or Crisis Shock"] --> S1["Stage 1: Mastermind (Strategy & Constraints)"]
    S1 --> S2["Stage 2: Workhorse v1 (Schedule, Budget, Checklist)"]
    S2 --> S3A["Deterministic Math Auditor"]
    S2 --> S3B["Devil's Advocate AI Critic"]
    S3A --> S3["Stage 3: Merged Audit Report (v1 Readiness)"]
    S3B --> S3
    S3 --> S4["Stage 4: Workhorse v2 (Patch & Before/After Diff)"]
    S4 --> S5["Stage 5: Final Deterministic Audit & Safeguard (Readiness 0-100)"]
```

1. **Stage 1 — Mastermind (`#FF8A3D`):** Computes exact `daysUntilEvent` and `budgetPerGuest`, locks in `>= 4` hard guardrails (including an 8–12% contingency reserve), and decomposes work into 4–6 measurable `taskAssignments`.
2. **Stage 2 — Workhorse v1 (`#FFD45C`):** Drafts an 8–12 block 24-hour `HH:MM` schedule, a 6–9 line itemized budget with calculation bases, and a 12–16 task phased checklist (`pre-event`, `day-of`, `post-event`).
3. **Stage 3 — Devil's Advocate (`#FF9EB1`):** Runs [`runDeterministicAudit`](./src/lib/auditor.ts) in code first, then feeds those exact findings plus the v1 plan into the AI Critic to emit 3–6 non-generic operational rejection tickets (`critical` / `warning`) and compute the v1 Readiness Score.
4. **Stage 4 — Workhorse v2 (`#FFD45C`):** Repairs every deterministic and AI critic ticket and produces an auditable `changesMade` diff log keyed by `issueId`.
5. **Stage 5 — Final Verification (`#8FD694`):** Re-runs `runDeterministicAudit` on the repaired plan, applies a proportional deterministic budget ceiling clamp (`DET-SAFEGUARD-CLAMP`) if any overage remains, and computes the final Readiness Score (`0–100`).

---

## Screenshots

### Live Multi-Agent Streaming Pipeline
![TrioPlan Live Multi-Agent Stream](docs/live-stream.png)

### Completed War Room, Budget & Hybrid Audit Verification
![TrioPlan Completed War Room & Audit](docs/war-room.png)

---

## Key Differentiators

- **Hybrid Deterministic + AI Auditor ([`src/lib/auditor.ts`](./src/lib/auditor.ts)):** Pure TypeScript checks mathematically verify **Budget Ceiling**, **Budget Utilization (`>= 80%`)**, **Contingency Reserve (`>= 5%`)**, **Minute-Level Schedule Overlaps & 24h `HH:MM` Format**, **Checklist Date Sanity**, and **Plan Completeness (`>= 6` schedule, `>= 5` budget, `>= 10` checklist)**—paired with Gemini risk critique for real-world logistics.
- **Before vs. After Audit Diff Log:** The **Audit Diff** tab pairs every Devil's Advocate ticket (`Math Check` vs `AI Critic`) with Workhorse v2's exact `Before (v1)` → `After (v2)` patch and `Action Taken`.
- **Crisis Mode Stress-Testing & Version Switcher:** Trigger live re-planning with **Budget -20%**, **Guests +30%**, **Delay +1 hr**, or any **Custom Shock** (e.g., *"Heavy rain forecast"*). The **Recent Runs** switcher (`localStorage` key `trioplan_history_v1`, up to 5 runs) persists plans across refreshes and lets you flip between **Original Plan** and **Crisis-Adapted Plan** in one click.
- **Instant Live Client Re-Audit:** Editing any budget amount inline or adding/deleting checklist tasks immediately re-runs `runDeterministicAudit` in the browser—updating Hard Checks, Readiness Score, and a **Live Re-Audited** badge with zero extra API calls.
- **Production Exports & Prompt Transparency:** One-click **`.ics` Calendar** download, **`.csv` Budget** export, **Copy MD** playbook, light-mode **Print PDF** stylesheet, and an in-app **Prompt Inspector** drawer exposing all four system prompts directly from [`src/lib/prompts.ts`](./src/lib/prompts.ts).

---

## Key Prompts Summary

| Agent | Role | Config | Core Responsibility |
| --- | --- | --- | --- |
| **Mastermind** | Lead Event Architect | `temp: 0.25`, `thinking: minimal` | Derives timeline urgency, per-guest economics, 8–12% contingency rules, and 4–6 measurable task assignments. |
| **Workhorse v1** | Operations Executor | `temp: 0.25`, `thinking: minimal` | Synthesizes 24h non-overlapping schedules, itemized budgets with unit bases, and phased checklists (or adapts `previousPlan` in Crisis Mode). |
| **Devil's Advocate** | Ruthless Risk Critic | `temp: 0.35`, `thinking: low` | Consumes deterministic audit results + v1 plan to expose AV, queue, power/weather, permit, and catering blind spots without repeating math checks. |
| **Workhorse v2** | Precision Patch Engineer | `temp: 0.25`, `thinking: minimal` | Resolves every math and AI critic ticket and emits an exact `before` → `after` `changesMade` diff log keyed by `issueId`. |

See [`./PROMPTS.md`](./PROMPTS.md) for the **full verbatim system prompts**, Zod output contracts, and all five iterative build prompts.

---

## Tech Stack

- **Framework:** Next.js 16.5.1 (App Router, Turbopack, Cache Components)
- **Language:** TypeScript (strict mode)
- **Styling:** Tailwind CSS v4 (`Bricolage_Grotesque`, `Fragment_Mono`, `Inter` via `next/font/google`)
- **AI SDK & Resilience:** `@google/genai` with structured JSON + Zod validation (`zod` v4), single-retry JSON repair, model rotation (`gemini-3.5-flash-lite` primary + 429 cooldown failover), and Vertex AI Express fallback
- **Icons:** `lucide-react`

---

## Local Setup Instructions

1. **Clone the repository and install dependencies:**
   ```bash
   git clone https://github.com/gowthamkumarratcha/promptwarsXsyntaxwar.git
   cd promptwarsXsyntaxwar
   npm install
   ```

2. **Configure environment variables:**  
   Create `.env.local` in the project root (never commit secrets; `.env*` and `.env.local` are ignored in [`.gitignore`](./.gitignore)):
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
   *(Optional: set comma-separated `GEMINI_API_KEYS=key1,key2` for automatic multi-key quota failover.)*

3. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser, pick one of the three starter presets (**College Fest**, **Tech Workshop**, **Birthday Party**), and click **Deploy Agent Trio**.

4. **Verify lint, types, and production build:**
   ```bash
   npm run lint
   npx tsc --noEmit
   npm run build
   ```
