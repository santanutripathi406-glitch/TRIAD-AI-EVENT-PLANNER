# PROMPTS
Honest status: **v1 runs in Local Planning Mode — deterministic TypeScript rules, no LLM calls.** The agent "instructions" below describe what each function implements. No live LLM prompts were executed.

## Main development prompt
The build specification (PromptWars × Syntax Squad, "TRIAD") was given to Claude in chat; the project was generated from it. The spec text is not reproduced here.

## Mastermind (`src/agents/mastermind.ts`)
Input: event inputs + revision flags. Output: tasks (id, name, description, priority, duration, dependencies, role, phase, timing). Draft 1 omits permissions and backup-plan tasks; revision adds them.

## Workhorse (`src/agents/workhorse.ts`)
Input: event inputs, tasks, flags. Output: schedule, budget lines, checklist, per-guest cost. Draft budget floors lines to ₹1,000 with no contingency; revision uses 8% contingency and forces the sum to equal the budget.

## Devil's Advocate (`src/agents/devils-advocate.ts`)
Checks (all-pairs overlap, task cycles, exact 8% contingency added): budget sum, negatives, contingency ≥5%, missing tasks, broken dependencies, schedule overlaps, durations, food/per-guest budget, crowd size, monsoon (outdoor, June–Dec), lead time, long duration, standing assumptions. Each finding has severity, reason, correction and target agent.

## Revision rules (`orchestrator.ts`)
Findings addressed to Mastermind/Workhorse set feedback flags and re-run those agents. Max 2 revisions. Findings addressed to the user are never auto-"fixed".

## Update: schedule window and ID mapping
Workhorse builds the event-day schedule inside [start, start+duration), setup and cleanup included; optional activities (briefing, refreshment break, second session) are dropped in that order if the window is short, and each drop is recorded as a limitation. Devil's Advocate re-validates: window bounds, all-pair overlaps, `taskId` → task mapping, schedule-entry dependency resolution (unknown IDs are errors), task-level ordering, cycles, missing essential phases (setup, arrival/registration, closing, cleanup), setup/registration/programme duration realism, and event-type risks (advisory). An impossible fit is a High finding addressed to the user, so the plan cannot be marked approved.
