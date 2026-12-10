import { describe, it, expect } from "vitest";
import { canRestore, canSubmitCompanyDeletion, deletionBlockers, recoveryUntil, restoreStatus } from "@/lib/company-lifecycle";

const base = { isDemo: false, subscriptionStatus: "suspended", unpaidInvoices: 0, companyName: "Acme Ltd", typedName: "Acme Ltd" };
describe("company lifecycle", () => {
  it("allows deletion only with exact name", () => {
    expect(deletionBlockers(base)).toEqual([]);
    expect(deletionBlockers({ ...base, typedName: "acme ltd" })).toHaveLength(1);
    expect(deletionBlockers({ ...base, typedName: " Acme Ltd " })).toHaveLength(1);
  });
  it("requires completed eligibility checks", () => {
    expect(canSubmitCompanyDeletion(base, "test-password", "Disposable test", false, false)).toBe(false);
    expect(canSubmitCompanyDeletion(base, "test-password", "Disposable test", true, false)).toBe(true);
  });
  it("requires password re-authentication input", () => expect(canSubmitCompanyDeletion(base, "", "Disposable test", true, false)).toBe(false));
  it("requires a deletion reason", () => expect(canSubmitCompanyDeletion(base, "test-password", "  a ", true, false)).toBe(false));
  it("blocks repeated submission during deletion", () => expect(canSubmitCompanyDeletion(base, "test-password", "Disposable test", true, true)).toBe(false));
  it("blocks demo companies", () => expect(deletionBlockers({ ...base, isDemo: true })).toHaveLength(1));
  it("blocks active subscriptions", () => expect(deletionBlockers({ ...base, subscriptionStatus: "active" })).toHaveLength(1));
  it("blocks unpaid invoices", () => expect(deletionBlockers({ ...base, unpaidInvoices: 2 })).toHaveLength(1));
  it("30-day recovery window", () => {
    const from = new Date("2026-12-01T00:00:00Z");
    expect(recoveryUntil(from, 30).toISOString()).toBe("2026-12-31T00:00:00.000Z");
    expect(canRestore("archived", "2026-12-31T00:00:00Z", new Date("2026-12-30T00:00:00Z"))).toBe(true);
    expect(canRestore("archived", "2026-12-31T00:00:00Z", new Date("2027-01-01T00:00:00Z"))).toBe(false);
    expect(canRestore("active", "2026-12-31T00:00:00Z", from)).toBe(false);
  });
  it("restores to previous status", () => { expect(restoreStatus("trial")).toBe("trial"); expect(restoreStatus(null)).toBe("suspended"); });
});
