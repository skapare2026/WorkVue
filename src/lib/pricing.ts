export type BillingCycle = "annual" | "monthly";

export type PublicPlan = {
  code: string;
  name: string;
  annual_price: number;
  monthly_price: number;
  annual_min_monthly: number;
  monthly_min_invoice: number;
  public_description: string;
  public_features: string[];
  public_recommended: boolean;
  promotional_offer: string;
  pricing_disclaimer: string;
};

export type PremiumAddon = {
  id: string;
  code: string;
  name: string;
  description: string;
  icon: string;
  sort: number;
};

export function calculateSubscription(plan: PublicPlan, employees: number, cycle: BillingCycle) {
  if (!Number.isInteger(employees) || employees < 1) throw new Error("Employee strength must be a positive whole number");
  if (plan.code.toLowerCase() === "enterprise") throw new Error("Enterprise requires a custom quote");
  const annual = cycle === "annual";
  const rate = Number(annual ? plan.annual_price : plan.monthly_price);
  const minimum = Number(annual ? plan.annual_min_monthly : plan.monthly_min_invoice);
  const monthlyEquivalent = Math.max(employees * rate, minimum);
  return {
    employees,
    rate,
    minimum,
    monthlyEquivalent,
    annualValue: monthlyEquivalent * 12,
    invoiceValue: annual ? monthlyEquivalent * 12 : monthlyEquivalent,
    commitment: annual ? "12-month annual commitment, invoiced annually" : "Monthly billing commitment, invoiced monthly",
  };
}

export const inr = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;

export const QUOTE_MODULES = [
  "Core HR and employee records", "Attendance and leave", "Payroll and payslips", "Claims and reimbursements",
  "Cash book and advances", "Field workforce and GPS", "Custom dashboards and analytics", "Integrations and data migration",
] as const;
