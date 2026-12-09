import type { Plan } from "@/types";
const KEY = "triad_plan_v2";
/** Shape guard so stale or corrupted stored data can never crash the UI. */
export function isPlan(p: unknown): p is Plan {
  const x = p as Plan | null;
  return !!x && typeof x.status === "string" && !!x.inp && Array.isArray(x.tasks) && !!x.out && Array.isArray(x.out.schedule) && Array.isArray(x.out.budget) && Array.isArray(x.out.check) && Array.isArray(x.out.limitations) && Array.isArray(x.final) && Array.isArray(x.fixed) && Array.isArray(x.log) && Array.isArray(x.audits) && !!x.window;
}
export function loadSaved(): { plan: Plan; ck: Record<string, boolean> } | null { try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); return s && isPlan(s.plan) ? { plan: s.plan, ck: s.ck && typeof s.ck === "object" ? s.ck : {} } : null; } catch { return null; } }
export function save(plan: Plan, ck: Record<string, boolean>) { try { localStorage.setItem(KEY, JSON.stringify({ plan, ck })); } catch { /* ignore */ } }
export function clearSaved() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
