import { describe, expect, it } from "vitest";
import { calculateSubscription, type PublicPlan } from "@/lib/pricing";

const essential: PublicPlan = { code: "essential", name: "Essential", annual_price: 149, monthly_price: 179, annual_min_monthly: 3999, monthly_min_invoice: 4799, public_description: "", public_features: [], public_recommended: false, promotional_offer: "", pricing_disclaimer: "" };
const professional: PublicPlan = { ...essential, code: "professional", name: "Professional", annual_price: 249, monthly_price: 299, annual_min_monthly: 6999, monthly_min_invoice: 8399 };

describe("approved WORKVUE public pricing", () => {
  it("uses ₹149 and the ₹3,999 minimum for annual Essential billing", () => {
    const result = calculateSubscription(essential, 20, "annual");
    expect(result.rate).toBe(149);
    expect(result.monthlyEquivalent).toBe(3999);
    expect(result.annualValue).toBe(47988);
  });
  it("uses ₹179 and the ₹4,799 minimum for monthly Essential billing", () => {
    const result = calculateSubscription(essential, 20, "monthly");
    expect(result.rate).toBe(179);
    expect(result.invoiceValue).toBe(4799);
  });
  it("uses ₹249 and employee count above the annual Professional minimum", () => {
    const result = calculateSubscription(professional, 50, "annual");
    expect(result.rate).toBe(249);
    expect(result.monthlyEquivalent).toBe(12450);
    expect(result.annualValue).toBe(149400);
  });
  it("uses ₹299 and the ₹8,399 minimum for monthly Professional billing", () => {
    const result = calculateSubscription(professional, 20, "monthly");
    expect(result.rate).toBe(299);
    expect(result.invoiceValue).toBe(8399);
  });
  it("does not calculate an automatic Enterprise price", () => {
    expect(() => calculateSubscription({ ...essential, code: "enterprise" }, 100, "annual")).toThrow("custom quote");
  });
});
