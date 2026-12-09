import type { BudgetLine, EventInput } from "@/types";
import { WEIGHTS } from "@/data/event-categories";
export const CONTINGENCY_RATE = 0.08;

/** Draft split used by Workhorse's first pass: floors each line to ₹1,000, no contingency (leaves money unallocated). */
export function draftBudget(inp: EventInput): BudgetLine[] {
  return Object.entries(WEIGHTS[inp.type]).map(([cat, w]) => {
    const amt = Math.floor((inp.budget * w) / 100 / 1000) * 1000;
    return { cat, amt, pct: (amt / inp.budget) * 100 };
  });
}

/**
 * Exact split: contingency = round(8% of total); the remaining pool is distributed proportionally by weight
 * using the largest-remainder method, so every amount is an integer and the sum equals `total` exactly.
 */
export function splitBudget(total: number, weights: Record<string, number>, rate = CONTINGENCY_RATE): BudgetLine[] {
  if (!Number.isInteger(total) || total < 0) throw new Error("Budget must be a non-negative integer rupee amount");
  const cont = Math.round(total * rate), pool = total - cont;
  const keys = Object.keys(weights), wsum = keys.reduce((a, k) => a + weights[k], 0);
  const raw = keys.map((k) => (pool * weights[k]) / wsum);
  const base = raw.map(Math.floor);
  let left = pool - base.reduce((a, b) => a + b, 0);
  raw.map((r, i) => ({ i, f: r - Math.floor(r) })).sort((a, b) => b.f - a.f || a.i - b.i).forEach(({ i }) => { if (left > 0) { base[i]++; left--; } });
  const lines = [...keys.map((cat, i) => ({ cat, amt: base[i] })), { cat: "Contingency", amt: cont }];
  // percentages to one decimal, reconciled to exactly 100.0 with the largest-remainder method
  const tenths = lines.map((l) => (total ? (l.amt * 1000) / total : 0)), fl = tenths.map(Math.floor); let rest = total ? 1000 - fl.reduce((a, b) => a + b, 0) : 0;
  tenths.map((t, i) => ({ i, f: t - Math.floor(t) })).sort((a, b) => b.f - a.f || a.i - b.i).forEach(({ i }) => { if (rest > 0) { fl[i]++; rest--; } });
  return lines.map((l, i) => ({ ...l, pct: fl[i] / 10 }));
}
export const contingencyBudget = (inp: EventInput): BudgetLine[] => splitBudget(inp.budget, WEIGHTS[inp.type]);

/** Independent arithmetic check. Returns a list of problems (empty = valid). */
export function validateBudget(lines: BudgetLine[], total: number): string[] {
  const errs: string[] = []; const sum = lines.reduce((a, l) => a + l.amt, 0);
  if (lines.some((l) => !Number.isInteger(l.amt))) errs.push("Non-integer rupee amount");
  if (lines.some((l) => l.amt < 0)) errs.push("Negative allocation");
  if (sum > total) errs.push(`Over-allocated by ₹${sum - total}`);
  if (sum < total) errs.push(`Under-allocated by ₹${total - sum}`);
  return errs;
}
