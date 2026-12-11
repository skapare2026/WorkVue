import { describe, expect, it } from "vitest";
import { essAccessStatus, ownEmployee, postAuthPath } from "@/lib/ess-access";

describe("ESS access and post-login rules", () => {
  it("deactivation wins over an existing account link or pending invitation", () => {
    expect(essAccessStatus({ linked: true, disabledAt: "2026-12-11T14:00:00Z", invitation: "Accepted" })).toBe("deactivated");
    expect(essAccessStatus({ linked: false, disabledAt: "2026-12-11T14:00:00Z", invitation: "Pending" })).toBe("deactivated");
  });
  it("distinguishes active, pending and genuinely unlinked access", () => {
    expect(essAccessStatus({ linked: true, disabledAt: null, invitation: "Accepted" })).toBe("active");
    expect(essAccessStatus({ linked: false, disabledAt: null, invitation: "Pending" })).toBe("invitation_pending");
    expect(essAccessStatus({ linked: false, disabledAt: null, invitation: "Expired" })).toBe("not_linked");
  });
  it("sends employee-only accounts to ESS and administrative roles to the dashboard", () => {
    expect(postAuthPath(["employee"], false)).toBe("/self-service");
    expect(postAuthPath(["hr_admin"], false)).toBe("/dashboard");
    expect(postAuthPath(["employee", "hr_admin"], false)).toBe("/dashboard");
    expect(postAuthPath(["finance_manager"], false)).toBe("/dashboard");
  });
  it("continues a secure invitation before choosing a workspace destination", () => {
    expect(postAuthPath(["employee"], true)).toBe("/accept-invite");
    expect(postAuthPath([], true)).toBe("/accept-invite");
  });
  it("maps only a complete own-employee profile and rejects missing data", () => {
    expect(ownEmployee(null)).toBeNull();
    expect(ownEmployee({ id: "EMP-1" })).toBeNull();
    expect(ownEmployee({ id: "EMP-1", name: "Asha Rao", designation: "Engineer", department: "Field", manager_id: null, joining_date: "2026-01-01", location: "Chennai", employment_type: "Full-time", status: "Active", email: "asha@example.test", phone: "+91 90000 00000" })).toMatchObject({ id: "EMP-1", managerId: null, status: "Active" });
  });
});
