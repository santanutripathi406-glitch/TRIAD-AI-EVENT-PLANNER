import { describe, it, expect } from "vitest";
import { validateInput } from "@/lib/validation";
import { mastermind } from "@/agents/mastermind";
import { workhorse } from "@/agents/workhorse";
import { devilsAdvocate } from "@/agents/devils-advocate";
import { runOrchestration, computeStatus } from "@/agents/orchestrator";
import type { EventInput } from "@/types";
const inp: EventInput = { type: "fest", date: "2099-03-15", budget: 150000, guests: 200, loc: "", dur: 6, startMin: 600, outdoor: false };
describe("validateInput", () => {
  it("accepts valid", () => expect(validateInput(inp, "2026-01-01")).toBe(""));
  it("rejects bad fields", () => {
    expect(validateInput({ ...inp, budget: 50 }, "2026-01-01")).not.toBe("");
    expect(validateInput({ ...inp, guests: 0 }, "2026-01-01")).not.toBe("");
    expect(validateInput({ ...inp, guests: 2.5 }, "2026-01-01")).not.toBe("");
    expect(validateInput({ ...inp, date: "2020-01-01" }, "2026-01-01")).toMatch(/past/);
    expect(validateInput({ ...inp, startMin: 1300 }, "2026-01-01")).not.toBe("");
    expect(validateInput({ ...inp, type: "x" as never }, "2026-01-01")).not.toBe("");
  });
});
describe("agents", () => {
  it("Mastermind draft lacks permissions task; revision adds it", () => {
    expect(mastermind(inp, {}).some((t) => /permission/i.test(t.name))).toBe(false);
    expect(mastermind(inp, { addTasks: true }).some((t) => /permission/i.test(t.name))).toBe(true);
  });
  it("Workhorse draft under-allocates; revision is exact with 8% contingency", () => {
    const d = workhorse(inp, mastermind(inp, {}), {}); expect(d.unallocated).toBeGreaterThan(0);
    const r = workhorse(inp, mastermind(inp, { addTasks: true }), { contingency: true });
    expect(r.allocated).toBe(150000); expect(r.unallocated).toBe(0); expect(r.perGuest).toBe(750);
  });
  it("Devil's Advocate flags draft problems and addresses them to the right agent", () => {
    const t = mastermind(inp, {}); const F = devilsAdvocate(inp, t, workhorse(inp, t, {}));
    expect(F.some((f) => f.to === "Workhorse" && f.sev === "High")).toBe(true);
    expect(F.some((f) => f.to === "Mastermind" && /permission/i.test(f.title))).toBe(true);
  });
  it("Devil's Advocate catches tampered boundaries, unknown task mapping and ID mismatches", () => {
    const t = mastermind(inp, { addTasks: true }); const base = () => workhorse(inp, t, { contingency: true });
    let o = base(); o.schedule[0] = { ...o.schedule[0], start: inp.startMin - 30 };
    expect(devilsAdvocate(inp, t, o).some((f) => f.sev === "High" && /before the event window/.test(f.title))).toBe(true);
    o = base(); o.schedule[o.schedule.length - 1].end += 30;
    expect(devilsAdvocate(inp, t, o).some((f) => f.sev === "High" && /after the event window/.test(f.title))).toBe(true);
    o = base(); o.schedule[2] = { ...o.schedule[2], taskId: "T99", dep: ["T6"] };
    const F = devilsAdvocate(inp, t, o); expect(F.some((f) => /unknown task/.test(f.title))).toBe(true); expect(F.some((f) => /unknown entry/.test(f.title))).toBe(true);
  });
  it("Devil's Advocate reports a limitation (no schedule) as a High finding for the user", () => {
    const tiny = { ...inp, dur: 0.5 }; const t = mastermind(tiny, { addTasks: true }); const o = workhorse(tiny, t, { contingency: true });
    expect(o.schedule).toEqual([]); expect(devilsAdvocate(tiny, t, o).some((f) => f.sev === "High" && f.to === "User")).toBe(true);
  });
  it("Devil's Advocate catches a tampered non-adjacent overlap", () => {
    const t = mastermind(inp, { addTasks: true }); const o = workhorse(inp, t, { contingency: true });
    o.schedule[5] = { ...o.schedule[5], start: o.schedule[1].start + 5 };
    expect(devilsAdvocate(inp, t, o).some((f) => f.sev === "High" && /overlap/i.test(f.title))).toBe(true);
  });
});
describe("orchestrator", () => {
  const p = runOrchestration(inp);
  it("revises and ends with exact budget, no High findings", () => {
    expect(p.rounds).toBeGreaterThanOrEqual(1); expect(p.rounds).toBeLessThanOrEqual(2);
    expect(p.out.allocated).toBe(inp.budget); expect(p.final.some((f) => f.sev === "High")).toBe(false);
    expect(p.status).not.toBe("NEEDS ATTENTION");
  });
  it("preserves initial and revised audits and logs every step", () => {
    expect(p.audits.length).toBe(p.rounds + 1); expect(p.audits[0].findings.length).toBeGreaterThan(p.audits[p.audits.length - 1].findings.length);
    expect(p.log.some((l) => l.rev === "Revision 1")).toBe(true); expect(p.log.at(-1)!.act).toBe("Final verdict");
  });
  it("schedule always sits inside the requested window for all durations and types", () => {
    for (const dur of [2, 3, 4, 6, 8, 12, 14]) for (const type of ["fest", "wedding", "workshop"] as const) {
      const q = runOrchestration({ ...inp, type, dur }); const end = inp.startMin + dur * 60;
      expect(q.out.schedule[0].start).toBe(inp.startMin); expect(q.out.schedule.at(-1)!.end).toBe(end); expect(q.window).toEqual({ start: inp.startMin, end });
      expect(q.final.filter((f) => f.sev === "High")).toEqual([]);
    }
  });
  it("tight budgets get advisories, not approval", () => expect(runOrchestration({ ...inp, budget: 10000 }).status).toBe("APPROVED WITH ADVISORIES"));
  it("computeStatus never approves with a High finding", () => {
    const f = (sev: "High" | "Medium" | "Low") => ({ sev, title: "", why: "", fix: "", to: "User" as const, key: "" });
    expect(computeStatus([f("High"), f("Low")])).toBe("NEEDS ATTENTION"); expect(computeStatus([f("Medium")])).toBe("APPROVED WITH ADVISORIES"); expect(computeStatus([f("Low")])).toBe("APPROVED");
  });
});
