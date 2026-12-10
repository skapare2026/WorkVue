import { describe, expect, it } from "vitest";
import { DEMO_ROLES, isOfficialEmail } from "@/lib/demo-roles";

describe("demo lead capture", () => {
  it("rejects free consumer mailboxes as official email", () => {
    expect(isOfficialEmail("a@gmail.com")).toBe(false);
    expect(isOfficialEmail("a@yahoo.co.in")).toBe(false);
  });
  it("accepts company domains", () => { expect(isOfficialEmail("krish@skaparegroup.com")).toBe(true); });
  it("offers the two secure demo personas", () => {
    expect(DEMO_ROLES.map((r) => r.label)).toEqual(["HR Administrator", "Employee"]);
  });
});
