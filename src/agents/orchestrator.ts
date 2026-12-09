import type { EventInput, Feedback, Finding, LogEntry, Plan } from "@/types";
import { mastermind } from "./mastermind";
import { workhorse } from "./workhorse";
import { devilsAdvocate } from "./devils-advocate";
const MAX_REVISIONS = 2;
/** Never approved while any High finding is open. */
export const computeStatus = (F: Finding[]) => F.some((x) => x.sev === "High") ? "NEEDS ATTENTION" : F.some((x) => x.sev === "Medium") ? "APPROVED WITH ADVISORIES" : "APPROVED";
const R = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
/** Mastermind → Workhorse → Devil's Advocate → (revise ≤2×) → verdict. */
export function runOrchestration(inp: EventInput): Plan {
  const log: LogEntry[] = []; const L = (a: string, act: string, res: string, issue: string, rev: string) => log.push({ t: new Date().toISOString(), a, act, res, issue, rev });
  const fb: Feedback = {}; let rounds = 0;
  let tasks = mastermind(inp, fb); L("Mastermind", "Decomposed event", `${tasks.length} tasks`, "", "Draft 1");
  let out = workhorse(inp, tasks, fb); L("Workhorse", "Built schedule, budget, checklist", `${out.schedule.length} activities, ${R(out.allocated)} allocated`, "", "Draft 1");
  let F: Finding[]; const first: Finding[] = []; const audits: Plan["audits"] = [];
  for (;;) {
    F = devilsAdvocate(inp, tasks, out);
    const fixable = F.filter((x) => x.to !== "User");
    audits.push({ round: rounds, findings: F });
    if (rounds === 0) first.push(...fixable);
    L("Devil's Advocate", `Audit round ${rounds + 1}`, `${F.length} findings`, fixable.length ? `${fixable.filter((x) => x.sev === "High").length} High to fix` : "", `Round ${rounds + 1}`);
    if (!fixable.length || rounds >= MAX_REVISIONS) break;
    rounds++;
    fixable.forEach((x) => { if (x.key === "addTasks") fb.addTasks = true; if (x.key === "contingency") fb.contingency = true; });
    L("Devil's Advocate", "Sent correction requests", [...new Set(fixable.map((x) => x.to))].join(" + "), "", `Revision ${rounds}`);
    if (fixable.some((x) => x.to === "Mastermind")) { tasks = mastermind(inp, fb); L("Mastermind", "Revised plan", `${tasks.length} tasks`, "", `Revision ${rounds}`); }
    out = workhorse(inp, tasks, fb); L("Workhorse", "Revised outputs", `${R(out.allocated)} allocated`, "", `Revision ${rounds}`);
  }
  const status = computeStatus(F);
  L("Devil's Advocate", "Final verdict", status, "", "Final");
  return { inp, tasks, out, final: F, fixed: first, status, rounds, log, audits, window: { start: inp.startMin, end: inp.startMin + Math.round(inp.dur * 60) }, mode: "Local Planning Mode" };
}
