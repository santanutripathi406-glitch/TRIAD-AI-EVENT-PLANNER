import { describe, it, expect } from "vitest";
import { splitBudget, validateBudget, draftBudget } from "@/lib/budget-calculator";
import { WEIGHTS } from "@/data/event-categories";
import type { EventType, EventInput } from "@/types";
const types = Object.keys(WEIGHTS) as EventType[];
const sum = (l: { amt: number }[]) => l.reduce((a, b) => a + b.amt, 0);
describe("splitBudget", () => {
  const totals = [1000, 1001, 9999, 12345, 150000, 99999, 1234567, 100000000];
  for (const t of types) for (const total of totals) it(`${t} ₹${total}: exact sum, integers, non-negative, 8% contingency`, () => {
    const l = splitBudget(total, WEIGHTS[t]);
    expect(sum(l)).toBe(total);
    expect(l.every((x) => Number.isInteger(x.amt) && x.amt >= 0)).toBe(true);
    expect(l.find((x) => x.cat === "Contingency")!.amt).toBe(Math.round(total * 0.08));
    expect(validateBudget(l, total)).toEqual([]);
    expect(Math.round(l.reduce((a, x) => a + x.pct * 10, 0))).toBe(1000);
  });
  it("rejects non-integer budgets", () => expect(() => splitBudget(100.5, WEIGHTS.fest)).toThrow());
});
describe("small budgets and edge cases", () => {
  it("₹1,000: contingency 80, everything integer/non-negative", () => { const l = splitBudget(1000, WEIGHTS.fest); expect(l.find((x) => x.cat === "Contingency")!.amt).toBe(80); expect(sum(l)).toBe(1000); });
  it("odd rounding: ₹1,001 contingency rounds to 80 and total reconciles", () => { const l = splitBudget(1001, WEIGHTS.wedding); expect(l.find((x) => x.cat === "Contingency")!.amt).toBe(80); expect(sum(l)).toBe(1001); });
  it("tiny totals never go negative or exceed the total", () => { for (const t of [0, 1, 7, 13, 99]) { const l = splitBudget(t, WEIGHTS.fest); expect(sum(l)).toBe(t); expect(l.every((x) => x.amt >= 0)).toBe(true); } });
});
describe("validateBudget", () => {
  it("flags over, under and negative", () => {
    expect(validateBudget([{ cat: "a", amt: 600, pct: 0 }, { cat: "b", amt: 600, pct: 0 }], 1000).join()).toMatch(/Over/);
    expect(validateBudget([{ cat: "a", amt: 500, pct: 0 }], 1000).join()).toMatch(/Under/);
    expect(validateBudget([{ cat: "a", amt: -5, pct: 0 }, { cat: "b", amt: 1005, pct: 0 }], 1000).join()).toMatch(/Negative/);
  });
  it("draft budget never exceeds the total and leaves money unallocated", () => {
    const d = draftBudget({ type: "fest", budget: 150000 } as EventInput);
    expect(sum(d)).toBeLessThanOrEqual(150000); expect(sum(d)).toBeLessThan(150000);
  });
});
