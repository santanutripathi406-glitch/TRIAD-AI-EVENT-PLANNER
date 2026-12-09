import type { EventInput, Priority, Seg } from "@/types";
import { MAIN } from "@/data/event-categories";

export interface PlanItem { id: string; taskId: string; name: string; desc: string; pr: Priority; pref: number; min: number; flex?: boolean; /** lower = dropped first; undefined = required */ dropRank?: number; dep: string[] }
export interface Dropped { id: string; name: string; reason: string }
export interface FitResult { segments: Seg[]; dropped: Dropped[]; limitation?: string }

/**
 * Fits ordered activities into [start, start+total) minutes. Every segment lies inside the window and the segments
 * tile it exactly. If the minimum needed exceeds the window, optional items are dropped (lowest dropRank first);
 * if even the required items cannot fit, no schedule is produced and a limitation is returned.
 */
export function fitSchedule(items: PlanItem[], start: number, total: number): FitResult {
  let kept = [...items]; const dropped: Dropped[] = [];
  const minSum = () => kept.reduce((a, i) => a + i.min, 0);
  while (minSum() > total) {
    const cand = kept.filter((i) => i.dropRank !== undefined).sort((a, b) => a.dropRank! - b.dropRank!)[0];
    if (!cand) return { segments: [], dropped, limitation: `A ${total}-minute window cannot hold the minimum ${minSum()} minutes needed for the required activities. Increase the duration.` };
    kept = kept.filter((i) => i !== cand);
    dropped.push({ id: cand.id, name: cand.name, reason: `${cand.name} omitted: ${total}-minute window too short for the full programme.` });
  }
  const droppedIds = new Map(items.filter((i) => !kept.includes(i)).map((i) => [i.id, i.dep]));
  const relink = (deps: string[]): string[] => [...new Set(deps.flatMap((d) => (droppedIds.has(d) ? relink(droppedIds.get(d)!) : [d])))];
  const d = kept.map((i) => i.pref); const S = d.reduce((a, b) => a + b, 0);
  if (S > total) { // shrink toward minimums, proportionally, then one minute at a time
    const room = kept.map((i, k) => d[k] - i.min), tr = room.reduce((a, b) => a + b, 0); let excess = S - total;
    kept.forEach((_, k) => { const cut = Math.min(room[k], Math.floor(((S - total) * room[k]) / tr)); d[k] -= cut; excess -= cut; });
    while (excess > 0) { let k = 0; kept.forEach((i, j) => { if (d[j] - i.min > d[k] - kept[k].min) k = j; }); d[k]--; excess--; }
  } else if (S < total) { // extra time goes to flexible items
    const fl = kept.map((i, k) => (i.flex ? k : -1)).filter((k) => k >= 0); const tgt = fl.length ? fl : [0]; let extra = total - S;
    tgt.forEach((k) => { d[k] += Math.floor(extra / tgt.length); }); extra -= Math.floor(extra / tgt.length) * tgt.length; d[tgt[0]] += extra;
  }
  let c = start;
  const segments = kept.map((i, k) => { const seg: Seg = { id: i.id, taskId: i.taskId, name: i.name, start: c, end: c + d[k], dep: relink(i.dep), pr: i.pr, desc: i.desc }; c += d[k]; return seg; });
  return { segments, dropped };
}

/** Event-day schedule for an event; the whole event window (including setup and cleanup) is [startMin, startMin + duration). */
export function buildEventSchedule(inp: EventInput): FitResult {
  const m = MAIN[inp.type];
  const items: PlanItem[] = [
    { id: "S1", taskId: "T7", name: "Setup & vendor arrival", desc: "Decor, AV test, signage", pr: "High", pref: inp.guests > 300 ? 75 : 60, min: 30, dep: [] },
    { id: "S2", taskId: "T7", name: "Final walkthrough & team briefing", desc: "Check power, seating, roles", pr: "Medium", pref: 15, min: 10, dropRank: 1, dep: ["S1"] },
    { id: "S3", taskId: "T8", name: "Guest arrival & registration", desc: "Registration desk open", pr: "High", pref: 30, min: 15, dep: ["S2"] },
    { id: "S4", taskId: "T8", name: "Welcome & opening", desc: "Inauguration / welcome", pr: "High", pref: 20, min: 10, dep: ["S3"] },
    { id: "S5", taskId: "T8", name: m[0], desc: "Main programme", pr: "High", pref: 60, min: 30, flex: true, dep: ["S4"] },
  ];
  if (inp.dur >= 4) items.push({ id: "S6", taskId: "T8", name: "Refreshment break", desc: "Food service", pr: "Medium", pref: 30, min: 15, dropRank: 2, dep: ["S5"] });
  items.push(
    { id: "S7", taskId: "T8", name: m[1], desc: "Main programme", pr: "Medium", pref: 60, min: 30, flex: true, dropRank: 3, dep: [inp.dur >= 4 ? "S6" : "S5"] },
    { id: "S8", taskId: "T8", name: "Closing & thanks", desc: "Wrap-up, feedback", pr: "Medium", pref: 20, min: 10, dep: ["S7"] },
    { id: "S9", taskId: "T9", name: "Cleanup & vendor settlement", desc: "Strip venue, settle vendors", pr: "Medium", pref: 45, min: 20, dep: ["S8"] },
  );
  return fitSchedule(items, inp.startMin, Math.round(inp.dur * 60));
}
