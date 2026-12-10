import { describe, expect, it } from "vitest";
import { cashBalance, monthlyCharge, needsAttention, type Plan, type Sub } from "@/lib/billing";

const plan: Plan = { code: "Professional", name: "Professional", price_per_employee: 149, min_monthly: 7500, implementation_fee: 35000, employee_limit: 500, modules: [] };
const sub = (o: Partial<Sub> = {}): Sub => ({ plan: "Professional", status: "active", billing_cycle: "monthly", custom_price_per_employee: null, min_monthly: null, implementation_fee: null, discount_pct: 0, employee_limit: null, renewal_date: null, trial_ends_on: null, ...o });

describe("subscription billing", () => {
  it("charges the minimum monthly bill for small teams", () => { expect(monthlyCharge(plan, sub(), 30)).toBe(7500); });
  it("charges per active employee above the minimum", () => { expect(monthlyCharge(plan, sub(), 100)).toBe(14900); });
  it("applies custom price and discount", () => { expect(monthlyCharge(plan, sub({ custom_price_per_employee: 120, discount_pct: 10 }), 100)).toBe(10800); });
  it("flags renewals due within 30 days", () => {
    expect(needsAttention(sub({ renewal_date: "2026-12-10" }), 30, "2026-11-25")).toBe(true);
    expect(needsAttention(sub({ renewal_date: "2027-03-01" }), 30, "2026-11-25")).toBe(false);
  });
});

describe("cash book", () => {
  it("₹5,000 advance less ₹1,200 expense and ₹300 return closes at ₹3,500", () => {
    expect(cashBalance([{ kind: "advance", amount: 5000 }, { kind: "expense", amount: 1200 }, { kind: "return", amount: 300 }]).closing).toBe(3500);
  });
});
