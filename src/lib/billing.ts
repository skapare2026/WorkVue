/** Pure billing maths for subscriptions (manual invoicing; no payment gateway). */
export type Plan = { code: string; name: string; price_per_employee: number; min_monthly: number; implementation_fee: number; employee_limit: number; modules: string[]; annual_price?: number | null; monthly_price?: number | null; annual_min_monthly?: number | null; monthly_min_invoice?: number | null; public_description?: string; public_features?: string[]; public_visible?: boolean; public_recommended?: boolean; promotional_offer?: string; volume_discounts?: unknown; pricing_disclaimer?: string };
export type Sub = { plan: string; status: string; billing_cycle: string; custom_price_per_employee: number | null; min_monthly: number | null; implementation_fee: number | null; discount_pct: number; employee_limit: number | null; renewal_date: string | null; trial_ends_on: string | null };

export function effectiveTerms(plan: Plan | undefined, s: Sub) {
  return {
    price: Number(s.custom_price_per_employee ?? plan?.price_per_employee ?? 0),
    min: Number(s.min_monthly ?? plan?.min_monthly ?? 0),
    implementation: Number(s.implementation_fee ?? plan?.implementation_fee ?? 0),
    limit: s.employee_limit ?? plan?.employee_limit ?? 0,
    discount: Number(s.discount_pct ?? 0),
  };
}

/** Monthly charge = max(minimum, active employees × per-employee price) less discount. */
export function monthlyCharge(plan: Plan | undefined, s: Sub, activeEmployees: number) {
  const t = effectiveTerms(plan, s);
  const gross = Math.max(t.min, activeEmployees * t.price);
  return Math.round(gross * (1 - t.discount / 100) * 100) / 100;
}

/** Counts toward MRR only when the subscription is paying (active). */
export const isRecurring = (s: Sub) => s.status === "active" && s.plan !== "Demo";

export function daysUntil(date: string | null, today = new Date().toISOString().slice(0, 10)) {
  if (!date) return null;
  return Math.round((Date.parse(date) - Date.parse(today)) / 86400000);
}
/** Renewal (or trial end) within the next N days, or already lapsed. */
export function needsAttention(s: Sub, within = 30, today?: string) {
  const d = daysUntil(s.status === "trial" ? s.trial_ends_on : s.renewal_date, today);
  return d !== null && d <= within;
}

/** Cash book balance: credits (advance, top-up, carry-forward) minus debits (expense, return). */
export type CashEntry = { kind: string; amount: number };
export function cashBalance(entries: CashEntry[]) {
  let credits = 0, debits = 0;
  for (const e of entries) (["advance", "top_up", "carry_forward"].includes(e.kind) ? (credits += Number(e.amount)) : (debits += Number(e.amount)));
  return { credits, debits, closing: credits - debits };
}
