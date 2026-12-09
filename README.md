# TRIAD — The AI Event Command Center
*Three Agents. One Plan. Zero Overlooked Details.*

## Problem
Organising an event means juggling schedule, budget and many small tasks; overspending, clashing timings and forgotten items appear too late, and a single AI draft may not catch its own mistakes.

## Solution
Enter event type, date, budget and guests. Three agents collaborate:
- **Mastermind** — decomposes the event into prioritised tasks with dependencies.
- **Workhorse** — builds the schedule, budget split (exact to the rupee) and phase checklist.
- **Devil's Advocate** — audits the output, rates findings Low/Medium/High, and sends corrections back (max 2 revisions). The plan is never marked approved while a High finding is open.

The first drafts are intentionally conservative (no contingency, no permissions task) so the audit/revision loop is visible; the audit rules themselves are real checks run on the data.

## Stack
Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4. No database, no paid services.

## Setup
```
npm install
npm run dev      # http://localhost:3000
npm run typecheck
npm test         # Vitest: 99 tests (budget, schedule, agents, orchestrator)
npm run build && npm start
```

## Local Planning Mode / AI API
v1 always runs **Local Planning Mode** (deterministic rules). `.env.example` reserves `LLM_API_KEY` but **LLM integration is not implemented**; the UI never claims a live LLM.

## Deploy (Vercel)
Push to GitHub, import the repo in Vercel, keep defaults (Next.js preset). No environment variables are required.

## PDF export
"Export PDF" opens the print dialog; choose *Save as PDF*.

## Budget and schedule engine
- Contingency = round(8% of total). The other 92% is split by event-type weights with the largest-remainder method, so every amount is an integer and the total is exact. `validateBudget` independently re-checks sums, negatives and integers.
- The event window is [start, start + duration) and **includes setup and cleanup**: `schedule-builder.ts` fits activities inside it, dropping optional ones (briefing, break, second session) when the window is short and reporting a limitation if even the required ones cannot fit. `validateSchedule` checks every pair for overlap, durations, listing order, the window boundaries, schedule-entry → task mapping (`taskId`), dependency resolution (unknown IDs are errors, never skipped) and cycles. `validateTasks` detects missing dependencies and cycles. Same-day events only; crossing midnight is not supported.
- The UI shows allocated and unallocated amounts separately and every audit round's findings (initial and revised).

## Limitations
- Costs are percentage allocations, not quotes; venue availability is not checked.
- Plan is for a single event day; pre-event tasks appear in the checklist with relative timings.
- Charts are CSS bars (no Recharts).
- Only same-day events; the whole event window (setup and cleanup included) must fit the chosen duration. Very short windows drop optional activities and say so under "Schedule limitations".
- No live LLM integration; the app is always **Local Planning Mode**. "Live AI Mode" does not exist in this version.
- Events cannot cross midnight.
- Not browser-tested on real devices; PDF export relies on the browser print dialog.

## Future improvements
Optional live LLM provider (server-side, schema-validated, with fallback), midnight-crossing events, multi-day schedules, vendor integrations.
