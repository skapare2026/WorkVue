import { describe, it, expect } from "vitest";
import { employeeSaveError } from "@/lib/employees-db";

describe("employee save errors", () => {
  it("reports duplicates clearly", () => expect(employeeSaveError({ code: "23505" })).toMatch(/already exists/));
  it("reports missing permission", () => expect(employeeSaveError({ code: "42501" })).toMatch(/permission/));
  it("reports plan limit", () => expect(employeeSaveError({ message: "Employee limit reached for plan" })).toMatch(/limit/));
});
