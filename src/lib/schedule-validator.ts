import type { Seg, Task } from "@/types";
export interface ScheduleIssue { kind: "overlap" | "duration" | "order" | "dependency" | "window" | "mapping" | "cycle"; message: string; ids: string[] }
export interface Window { start: number; end: number }
const overlaps = (a: Seg, b: Seg) => a.start < b.end && b.start < a.end;

/**
 * Validates a schedule against its planning tasks and the allowed event window. Never skips unknown references:
 * a dependency or taskId that does not resolve is reported as an error.
 * Same-day events only (no midnight crossing).
 */
export function validateSchedule(s: Seg[], tasks: Task[], win: Window): ScheduleIssue[] {
  const out: ScheduleIssue[] = []; const byId = new Map(s.map((x) => [x.id, x])); const taskIds = new Set(tasks.map((t) => t.id));
  s.forEach((x) => {
    if (x.end <= x.start) out.push({ kind: "duration", message: `${x.name} has zero or negative duration`, ids: [x.id] });
    if (x.start < win.start) out.push({ kind: "window", message: `${x.name} starts before the event window opens`, ids: [x.id] });
    if (x.end > win.end) out.push({ kind: "window", message: `${x.name} finishes after the event window closes`, ids: [x.id] });
    if (!taskIds.has(x.taskId)) out.push({ kind: "mapping", message: `Schedule entry ${x.id} (${x.name}) maps to unknown task "${x.taskId}"`, ids: [x.id, x.taskId] });
    x.dep.forEach((d) => {
      const p = byId.get(d);
      if (!p) out.push({ kind: "dependency", message: `Schedule entry ${x.id} (${x.name}) depends on unknown entry "${d}" (ID mismatch)`, ids: [x.id, d] });
      else if (p.end > x.start) out.push({ kind: "dependency", message: `${x.name} starts before its dependency ${p.name} ends`, ids: [x.id, p.id] });
    });
  });
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) if (overlaps(s[i], s[j])) out.push({ kind: "overlap", message: `${s[i].name} overlaps ${s[j].name}`, ids: [s[i].id, s[j].id] });
  for (let i = 1; i < s.length; i++) if (s[i].start < s[i - 1].start) out.push({ kind: "order", message: `${s[i].name} is listed after ${s[i - 1].name} but starts earlier`, ids: [s[i].id, s[i - 1].id] });
  // task-level ordering: if both a task and its dependency are scheduled, the dependency must finish first. Unscheduled deps are pre-event tasks.
  const span = (id: string) => { const m = s.filter((x) => x.taskId === id); return m.length ? { start: Math.min(...m.map((x) => x.start)), end: Math.max(...m.map((x) => x.end)) } : null; };
  tasks.forEach((t) => t.dep.forEach((d) => { const a = span(t.id), b = span(d); if (a && b && b.end > a.start) out.push({ kind: "dependency", message: `Task ${t.id} is scheduled before its dependency ${d} finishes`, ids: [t.id, d] }); }));
  const color = new Map<string, number>();
  const visit = (id: string, path: string[]): void => {
    const n = byId.get(id); if (!n || color.get(id) === 2) return;
    if (color.get(id) === 1) { out.push({ kind: "cycle", message: `Schedule dependency cycle: ${[...path, id].join(" → ")}`, ids: [...path, id] }); return; }
    color.set(id, 1); n.dep.forEach((d) => visit(d, [...path, id])); color.set(id, 2);
  };
  s.forEach((x) => visit(x.id, []));
  return out;
}

export interface TaskIssue { kind: "missing" | "cycle"; message: string; ids: string[] }
/** Task graph check: unknown dependencies and cycles. */
export function validateTasks(tasks: Task[]): TaskIssue[] {
  const out: TaskIssue[] = []; const ids = new Set(tasks.map((t) => t.id));
  tasks.forEach((t) => t.dep.forEach((d) => { if (!ids.has(d)) out.push({ kind: "missing", message: `Task ${t.id} depends on missing ${d}`, ids: [t.id, d] }); }));
  const state = new Map<string, number>(); const map = new Map(tasks.map((t) => [t.id, t]));
  const visit = (id: string, path: string[]): void => {
    if (state.get(id) === 2 || !map.has(id)) return;
    if (state.get(id) === 1) { out.push({ kind: "cycle", message: `Dependency cycle: ${[...path, id].join(" → ")}`, ids: [...path, id] }); return; }
    state.set(id, 1); map.get(id)!.dep.forEach((d) => visit(d, [...path, id])); state.set(id, 2);
  };
  tasks.forEach((t) => visit(t.id, []));
  return out;
}
