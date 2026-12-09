import type { EventInput, Feedback, Task, WorkOutput } from "@/types";
import { buildEventSchedule } from "@/lib/schedule-builder";
import { contingencyBudget, draftBudget } from "@/lib/budget-calculator";
/** Agent 2: builds schedule, budget and checklist from Mastermind's tasks (+ auditor feedback). */
export function workhorse(inp: EventInput, tasks: Task[], fb: Feedback): WorkOutput {
  const budget = fb.contingency ? contingencyBudget(inp) : draftBudget(inp);
  const { segments: schedule, dropped, limitation } = buildEventSchedule(inp);
  const limitations = [...(limitation ? [limitation] : []), ...dropped.map((d) => d.reason)];
  const allocated = budget.reduce((a, b) => a + b.amt, 0);
  return { budget, schedule, check: tasks.map((t) => ({ id: t.id, ph: t.ph, text: `${t.name} — ${t.when}`, pr: t.pr })), allocated, unallocated: inp.budget - allocated, perGuest: inp.budget / inp.guests, limitations };
}
