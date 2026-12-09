import type { EventInput, Finding, Task, WorkOutput } from "@/types";
import { validateSchedule, validateTasks } from "@/lib/schedule-validator";
import { validateBudget } from "@/lib/budget-calculator";
const R = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
/** Agent 3: independent audit. Returns findings with severity, reason, correction and which agent must fix it. */
export function devilsAdvocate(inp: EventInput, tasks: Task[], out: WorkOutput): Finding[] {
  const F: Finding[] = []; const f = (sev: Finding["sev"], title: string, why: string, fix: string, to: Finding["to"], key: string) => F.push({ sev, title, why, fix, to, key });
  const sum = out.budget.reduce((a, c) => a + c.amt, 0);
  if (sum !== inp.budget) f("High", `Budget does not add up: ${R(sum)} allocated vs ${R(inp.budget)}`, "Allocations must equal the stated budget.", "Re-split so allocations equal the total exactly.", "Workhorse", "contingency");
  validateBudget(out.budget, inp.budget).filter((e) => /Negative|Non-integer/.test(e)).forEach((e) => f("High", e, "Allocations must be non-negative whole rupees.", "Recompute allocations.", "Workhorse", "neg"));
  const cont = out.budget.find((b) => b.cat === "Contingency");
  if (!cont || cont.amt !== Math.round(inp.budget * 0.08)) f("High", "Contingency missing or not 8% of budget", "Any overrun or vendor failure has nothing to absorb it.", "Add an ~8% contingency line.", "Workhorse", "contingency");
  if (!tasks.some((t) => /permission/i.test(t.name))) f("High", "Missing task: permissions & safety clearances", "Events can be stopped without venue/authority approvals.", "Add a permissions & safety task before final run-of-show.", "Mastermind", "addTasks");
  if (!tasks.some((t) => /contingency/i.test(t.name))) f("Medium", "Missing task: contingency/backup plan", "No fallback for power, weather or vendor no-show.", "Add a backup-plan task.", "Mastermind", "addTasks");
  validateTasks(tasks).forEach((i) => f("High", i.message, "Broken task dependencies make the plan unexecutable.", "Fix the dependency graph.", "Mastermind", "dep"));
  const win = { start: inp.startMin, end: inp.startMin + Math.round(inp.dur * 60) };
  if (out.limitations.length && !out.schedule.length) f("High", "No valid schedule could be built", out.limitations[0], "Increase the event duration.", "User", "nosched");
  else {
    out.limitations.forEach((l) => f("Medium", l, "Some activities were removed so the plan fits the requested duration.", "Extend the duration if you need them.", "User", "dropped"));
    const has = (re: RegExp) => out.schedule.some((x) => re.test(x.name));
    ([[/registration|arrival/i, "guest arrival/registration"], [/closing/i, "closing"], [/cleanup/i, "cleanup"], [/setup/i, "setup"]] as [RegExp, string][]).forEach(([re, n]) => { if (!has(re)) f("High", `Schedule is missing ${n}`, "Essential event phase absent.", `Add ${n} to the schedule.`, "Workhorse", "essential"); });
    const dur = (re: RegExp) => out.schedule.filter((x) => re.test(x.name)).reduce((a, x) => a + x.end - x.start, 0);
    if (dur(/setup/i) < 30 && inp.guests > 100) f("Medium", `Setup only ${dur(/setup/i)} min for ${inp.guests} guests`, "Too little time to place decor, test AV and brief vendors.", "Lengthen the event or reduce scope.", "User", "setup");
    if (dur(/arrival/i) < (inp.guests > 300 ? 20 : 10)) f("Medium", `Registration window of ${dur(/arrival/i)} min may be too short for ${inp.guests} guests`, "Queues delay the programme.", "Add registration desks or lengthen the event.", "User", "reg");
    const prog = out.schedule.filter((x) => x.desc === "Main programme").reduce((a, x) => a + x.end - x.start, 0);
    if (prog < 45) f("Medium", `Main programme only ${prog} min`, "Very little content time after setup, arrival and cleanup.", "Extend the event duration.", "User", "prog");
  }
  validateSchedule(out.schedule, tasks, win).forEach((i) => f("High", i.message, `Schedule ${i.kind} problem: essential activities must not conflict.`, "Re-sequence the schedule.", "Workhorse", i.kind));
  const food = out.budget.find((b) => b.cat === "Food & refreshments");
  if (food && food.amt / inp.guests < 150) f("Medium", `Food budget ≈ ${R(food.amt / inp.guests)} per guest`, "Likely too low for a full meal; may mean snacks only.", "Raise budget, cut guests, or limit to light refreshments.", "User", "food");
  if (inp.budget / inp.guests < 300) f("Medium", `Total ≈ ${R(inp.budget / inp.guests)} per guest`, "Very tight overall; scope may suffer.", "Reduce scope or increase budget.", "User", "pg");
  if (inp.guests > 500) f("Medium", `Large crowd (${inp.guests})`, "Needs crowd control and safety staffing; venue capacity not verified.", "Confirm venue capacity in writing.", "User", "cap");
  const mo = new Date(inp.date).getMonth(), days = Math.round((new Date(inp.date).getTime() - new Date(new Date().toDateString()).getTime()) / 864e5);
  if (inp.outdoor && (mo >= 5)) f("Medium", "Outdoor event in a typically rainy period", "Monsoon months in much of India raise rain risk (Jun–Dec).", "Arrange covered/indoor fallback.", "User", "wx");
  if (days < 14) f("Medium", `Only ${days} days lead time`, "Vendor/venue availability is unconfirmed and may be tight.", "Prioritise venue and catering bookings immediately.", "User", "lead");
  const TYPE_RISK: Record<string, string> = { fest: "Crowd flow and stage safety need volunteer marshals", wedding: "Ceremony and catering timings depend on family and vendor coordination", conference: "Speaker and AV failures can derail the agenda", workshop: "Materials and connectivity must be tested beforehand", birthday: "Cake, venue rules and guest allergies need confirming", seminar: "Have a backup speaker or recorded content" };
  if (TYPE_RISK[inp.type]) f("Low", `Event-type risk: ${TYPE_RISK[inp.type]}`, "Common failure point for this event type.", "Assign an owner and a backup.", "User", "typerisk");
  if (inp.dur >= 8) f("Low", `Long event (${inp.dur}h)`, "Fatigue; one break may be insufficient.", "Add a second break.", "User", "long");
  f("Low", "Assumption: costs are percentage-based estimates", "No vendor quotes or venue availability were checked.", "Get real quotes before committing.", "User", "asm");
  return F;
}
