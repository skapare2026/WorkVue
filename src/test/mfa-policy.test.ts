import { describe, expect, it } from "vitest";
import { assertMfaPolicy, needsMfaChallenge } from "@/lib/mfa-policy";

describe("optional MFA policy", () => {
  for (const role of ["Super Admin", "Organization Admin", "HR Admin", "Finance Manager", "Reporting Manager", "Employee"]) {
    it(`${role} has no global authenticator barrier at aal1`, () => {
      expect(needsMfaChallenge(false, "aal1")).toBe(false);
    });
  }
  it("requires verification only when the organization explicitly opts in", () => {
    expect(needsMfaChallenge(true, "aal1")).toBe(true);
    expect(needsMfaChallenge(true, "aal2")).toBe(false);
  });
  it("permits password-authenticated backend operations when policy is satisfied", async () => {
    await expect(assertMfaPolicy({ rpc: async () => ({ data: true, error: null }) })).resolves.toBeUndefined();
  });
  it("denies backend operations when organization MFA is not satisfied", async () => {
    await expect(assertMfaPolicy({ rpc: async () => ({ data: false, error: null }) })).rejects.toThrow("requires authenticator");
  });
  it("fails closed on policy lookup errors", async () => {
    await expect(assertMfaPolicy({ rpc: async () => ({ data: null, error: { message: "unavailable" } }) })).rejects.toThrow("Could not check");
  });
});