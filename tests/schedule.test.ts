import { describe, it, expect } from "vitest";
import { validateSchedule, validateTasks } from "@/lib/schedule-validator";
import { buildEventSchedule, fitSchedule, type PlanItem } from "@/lib/schedule-builder";
import type { EventInput, Seg, Task } from "@/types";
const W = { start: 600, end: 960 };
const S = (id: string, start: number, end: number, dep: string[] = [], taskId = "T8"): Seg => ({ id, taskId, name: id, start, end, dep, pr: "High", desc: "" });
const T = (id: string, dep: string[] = []): Task => ({ id, name: id, desc: "", pr: "High", d: 1, dep, role: "", ph: "", when: "" });
const TASKS = [T("T7"), T("T8", ["T7"]), T("T9", ["T8"])];
const ev = (dur: number, startMin = 600, extra: Partial<EventInput> = {}): EventInput => ({ type: "fest", date: "2099-01-01", budget: 100000, guests: 100, loc: "", dur, startMin, outdoor: false, ...extra });
const inWindow = (s: Seg[], start: number, total: number) => s.every((x) => x.start >= start && x.end <= start + total && x.end > x.start);
const tiles = (s: Seg[], start: number, total: number) => s[0].start === start && s.at(-1)!.end === start + total && s.every((x, i) => i === 0 || x.start === s[i - 1].end);

describe("buildEventSchedule: duration boundaries", () => {
  for (const [label, dur] of [["short (2h)", 2], ["normal (6h)", 6], ["long (12h)", 12]] as const) it(`${label}: inside window, tiles it exactly, ends at start+duration`, () => {
    const r = buildEventSchedule(ev(dur)); const total = dur * 60;
    expect(r.limitation).toBeUndefined(); expect(inWindow(r.segments, 600, total)).toBe(true); expect(tiles(r.segments, 600, total)).toBe(true);
    expect(r.segments[0].start).toBe(600); expect(r.segments.at(-1)!.end).toBe(600 + total);
  });
  it("short event keeps all required phases and a reasonable programme", () => {
    const names = buildEventSchedule(ev(2)).segments.map((s) => s.name).join("|");
    expect(names).toMatch(/Setup/); expect(names).toMatch(/registration/); expect(names).toMatch(/Closing/); expect(names).toMatch(/Cleanup/);
  });
  it("never starts before the event even for an early start (02:00 → setup inside window)", () => expect(buildEventSchedule(ev(4, 120)).segments[0].start).toBe(120));
  it("fractional hours stay integer and in window", () => { const r = buildEventSchedule(ev(2.5)); expect(inWindow(r.segments, 600, 150)).toBe(true); expect(r.segments.every((s) => Number.isInteger(s.start) && Number.isInteger(s.end))).toBe(true); });
  it("every entry maps to a real task and all dependencies resolve", () => {
    const r = buildEventSchedule(ev(6)); const tasks = [T("T7"), T("T8", ["T7"]), T("T9", ["T8"])];
    expect(validateSchedule(r.segments, tasks, { start: 600, end: 960 })).toEqual([]);
  });
});
describe("fitSchedule: too many tasks / too little time", () => {
  const item = (id: string, pref: number, min: number, dropRank?: number, dep: string[] = []): PlanItem => ({ id, taskId: "T8", name: id, desc: "", pr: "High", pref, min, dropRank, dep });
  it("drops optional activities (lowest rank first) when the window is too short, and relinks dependencies", () => {
    const items = [item("a", 60, 30), item("b", 30, 20, 1, ["a"]), item("c", 30, 20, 2, ["b"]), item("d", 40, 20, undefined, ["c"])];
    const r = fitSchedule(items, 0, 65);
    expect(r.dropped.map((d) => d.id)).toEqual(["b", "c"]); expect(r.segments.map((s) => s.id)).toEqual(["a", "d"]);
    expect(r.segments[1].dep).toEqual(["a"]); expect(inWindow(r.segments, 0, 65)).toBe(true); expect(tiles(r.segments, 0, 65)).toBe(true);
  });
  it("reports a limitation instead of an invalid schedule when required activities cannot fit", () => {
    const r = fitSchedule([item("a", 60, 50), item("b", 60, 50)], 0, 60);
    expect(r.segments).toEqual([]); expect(r.limitation).toMatch(/cannot hold/);
  });
  it("shrinks over-long preferences to fit and never goes below minimums", () => {
    const r = fitSchedule([item("a", 100, 30), item("b", 100, 30)], 100, 100);
    expect(inWindow(r.segments, 100, 100)).toBe(true); expect(r.segments.every((s) => s.end - s.start >= 30)).toBe(true);
  });
  it("extends flexible items when time is spare", () => {
    const r = fitSchedule([{ ...item("a", 30, 10), flex: true }, item("b", 30, 10)], 0, 120);
    expect(r.segments[0].end - r.segments[0].start).toBe(90); expect(tiles(r.segments, 0, 120)).toBe(true);
  });
});
describe("validateSchedule", () => {
  it("accepts a clean schedule", () => expect(validateSchedule([S("a", 600, 700, [], "T7"), S("b", 700, 800, ["a"])], TASKS, W)).toEqual([]));
  it("detects an activity starting before the event", () => expect(validateSchedule([S("a", 500, 700, [], "T7")], TASKS, W).some((i) => i.kind === "window" && /before/.test(i.message))).toBe(true));
  it("detects an activity finishing after the event", () => expect(validateSchedule([S("a", 900, 1000, [], "T7")], TASKS, W).some((i) => i.kind === "window" && /after/.test(i.message))).toBe(true));
  it("detects NON-adjacent overlap", () => { const r = validateSchedule([S("a", 600, 800, [], "T7"), S("b", 800, 820), S("c", 700, 750)], TASKS, W); expect(r.some((i) => i.kind === "overlap" && i.ids.includes("a") && i.ids.includes("c"))).toBe(true); });
  it("detects zero/negative duration, ordering", () => {
    expect(validateSchedule([S("a", 610, 610, [], "T7")], TASKS, W).some((i) => i.kind === "duration")).toBe(true);
    expect(validateSchedule([S("a", 700, 750, [], "T7"), S("b", 600, 650)], TASKS, W).some((i) => i.kind === "order")).toBe(true);
  });
  it("detects dependency starting too early", () => expect(validateSchedule([S("a", 600, 700, [], "T7"), S("b", 650, 800, ["a"])], TASKS, W).some((i) => i.kind === "dependency")).toBe(true));
  it("reports mismatched IDs (T-id used where an S-id is required) instead of ignoring them", () => {
    const r = validateSchedule([S("S1", 600, 700, ["T6"], "T7")], TASKS, W);
    expect(r.some((i) => i.kind === "dependency" && /unknown entry "T6"/.test(i.message))).toBe(true);
  });
  it("reports entries mapped to unknown tasks", () => expect(validateSchedule([S("S1", 600, 700, [], "T99")], TASKS, W).some((i) => i.kind === "mapping")).toBe(true));
  it("detects task-level ordering violations", () => expect(validateSchedule([S("a", 600, 700, [], "T8"), S("b", 700, 800, ["a"], "T7")], TASKS, W).some((i) => /scheduled before its dependency/.test(i.message))).toBe(true));
  it("detects schedule dependency cycles", () => expect(validateSchedule([S("a", 600, 700, ["b"], "T7"), S("b", 700, 800, ["a"])], TASKS, W).some((i) => i.kind === "cycle")).toBe(true));
});
describe("validateTasks", () => {
  it("accepts a DAG", () => expect(validateTasks([T("1"), T("2", ["1"])])).toEqual([]));
  it("detects missing dependency, naming the tasks", () => { const r = validateTasks([T("1", ["x"])]); expect(r[0].kind).toBe("missing"); expect(r[0].ids).toEqual(["1", "x"]); });
  it("detects cycles", () => expect(validateTasks([T("1", ["2"]), T("2", ["1"])]).some((i) => i.kind === "cycle")).toBe(true));
});
