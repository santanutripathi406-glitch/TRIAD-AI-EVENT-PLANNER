# Architecture
Browser (`src/components/Planner.tsx`) → `POST /api/generate-plan` (`route.ts`, validates input) → `runOrchestration` (`src/agents/orchestrator.ts`).

Loop: `mastermind()` → `workhorse()` → `devilsAdvocate()` → if findings are addressed to Mastermind/Workhorse, set feedback flags and re-run the affected agents (max 2 revisions) → final audit → status (`NEEDS ATTENTION` if any High remains, `APPROVED WITH ADVISORIES` if Medium remains, else `APPROVED`).

Each agent is a pure function with its own typed inputs/outputs (`src/types`). Math lives in `src/lib/budget-calculator.ts`; schedule checks in `src/lib/schedule-validator.ts`. Persistence: browser localStorage. Export: browser print dialog → Save as PDF.

## Modules
- `src/agents/{mastermind,workhorse,devils-advocate,orchestrator}.ts` — agents + loop (`computeStatus`, `MAX_REVISIONS=2`).
- `src/lib/budget-calculator.ts` — `draftBudget`, `splitBudget` (largest remainder), `validateBudget`.
- `src/lib/schedule-validator.ts` — `validateSchedule` (all-pairs overlap, order, bounds, dependencies), `validateTasks` (missing, cycles).
- `src/lib/{validation,storage,pdf-export}.ts`, `src/app/api/generate-plan/route.ts`, `src/components/Planner.tsx`.
- `tests/*.test.ts` — Vitest suites for budget, schedule and agents/orchestrator.
- `Plan.audits` stores every audit round, so initial and revised findings are both preserved.
- `src/lib/schedule-builder.ts` — `fitSchedule` (generic window fitting, optional-item dropping, dependency relinking) and `buildEventSchedule`. Schedule entries carry `taskId` (T-id of the originating task) and `dep` (S-ids of schedule entries).
- Schedule window: `[startMin, startMin + duration)`; `Plan.window` stores it and `Plan.out.limitations` lists dropped activities or an impossible-fit message.
- Storage key `triad_plan_v2` with a shape guard (`isPlan`) that discards stale/corrupt saved data.
