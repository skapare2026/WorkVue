import { describe, expect, it } from "vitest";
import { leaveConflict, creditBalance, unpaidLeaveDays, DEFAULT_LEAVE_POLICY, payroll, rankCandidates, shiftConflicts, type Leave } from "@/lib/hr-logic";

const L = (p: Partial<Leave>): Leave => ({ id: "x", empId: "E1", type: "Paid", from: "2026-11-02", to: "2026-11-03", reason: "", status: "Approved", ...p });

describe("leave", () => {
  it("blocks overlap with approved leave", () => {
    expect(leaveConflict([L({ id: "a" })], { id: "b", empId: "E1", type: "Unpaid", from: "2026-11-03", to: "2026-11-04" })).toMatch(/Overlaps/);
  });
  it("allows non-overlapping leave", () => {
    expect(leaveConflict([L({ id: "a" })], { id: "b", empId: "E1", type: "Unpaid", from: "2026-11-04", to: "2026-11-04" })).toBeNull();
  });
  const P = DEFAULT_LEAVE_POLICY;
  it("credits 2 days per month from January (year expiry)", () => {
    expect(creditBalance({ policy: { ...P, expiry: "year" }, joiningDate: "2020-01-01", asOf: "2026-11-15", leaves: [], empId: "E1" }).credited).toBe(22);
  });
  it("credits from the joining month only", () => {
    expect(creditBalance({ policy: { ...P, expiry: "year" }, joiningDate: "2026-10-21", asOf: "2026-11-15", leaves: [], empId: "E1" }).credited).toBe(4);
  });
  it("does not carry unused credit into the next year", () => {
    expect(creditBalance({ policy: { ...P, expiry: "year" }, joiningDate: "2020-01-01", asOf: "2027-01-10", leaves: [], empId: "E1" }).available).toBe(2);
  });
  it("default: unused days expire at month end, so only 2 days per month", () => {
    expect(creditBalance({ policy: P, joiningDate: "2020-01-01", asOf: "2026-11-15", leaves: [], empId: "E1" }).available).toBe(2);
  });
  it("deducts approved paid leave from credit", () => {
    expect(creditBalance({ policy: P, joiningDate: "2026-11-01", asOf: "2026-11-20", leaves: [L({})], empId: "E1" }).available).toBe(0);
  });
  it("blocks paid leave beyond available credit", () => {
    expect(leaveConflict([], { id: "b", empId: "E1", type: "Paid", from: "2026-11-02", to: "2026-11-04" }, { policy: P, joiningDate: "2026-11-01" })).toMatch(/Insufficient/);
  });
  it("statutory maternity leave does not use paid credit", () => {
    expect(leaveConflict([], { id: "b", empId: "E1", type: "Maternity", from: "2026-11-02", to: "2027-04-01" }, { policy: P, joiningDate: "2026-11-01" })).toBeNull();
  });
  it("counts approved unpaid working days for payroll", () => {
    expect(unpaidLeaveDays([L({ type: "Unpaid", from: "2026-11-07", to: "2026-11-09" })], "E1", "2026-11-01", "2026-11-30")).toBe(2);
  });
});

describe("shifts", () => {
  it("flags Morning vs General overlap but not Morning vs Evening", () => {
    const all = [{ id: "1", empId: "E1", date: "2026-11-01", shift: "Morning" as const }];
    expect(shiftConflicts(all, { empId: "E1", date: "2026-11-01", shift: "General" })).toHaveLength(1);
    expect(shiftConflicts(all, { empId: "E1", date: "2026-11-01", shift: "Evening" })).toHaveLength(0);
  });
});

describe("field allocation", () => {
  const base = {
    profiles: [
      { empId: "A", region: "Pune", skills: ["EV"], certs: [{ name: "C", expiry: "2027-01-01" }], evInstalls: 10 },
      { empId: "B", region: "Mumbai", skills: ["EV"], certs: [], evInstalls: 50 },
    ],
    activeIds: new Set(["A", "B"]), shifts: [], assigns: [], skill: "EV", location: "Pune",
    from: "2026-11-05", to: "2026-11-06", joinYears: {},
  };
  it("ranks location match higher", () => {
    expect(rankCandidates({ ...base, leaves: [] }).map((c) => c.empId)).toEqual(["A", "B"]);
  });
  it("marks someone on approved leave ineligible", () => {
    const r = rankCandidates({ ...base, leaves: [L({ empId: "A", from: "2026-11-06", to: "2026-11-06" })] });
    expect(r[0]?.empId).toBe("B");
    expect(r.find((c) => c.empId === "A")!.eligible).toBe(false);
  });
});

describe("payroll", () => {
  it("computes net for 60000 gross", () => {
    const p = payroll(60000);
    expect(p.basic).toBe(30000); expect(p.pf).toBe(1800); expect(p.tds).toBe(3000);
    expect(p.net).toBe(60000 - 1800 - 200 - 3000);
  });
  it("applies loss of pay per absent day", () => expect(payroll(30000, 2).lop).toBe(2000));
});

import { evaluateMonth, proposeLop, DEFAULT_POLICY, type AttRecord } from "@/lib/hr-logic";
describe("attendance grace & LOP", () => {
  const R = (date: string, checkIn: string | null): AttRecord => ({ empId: "E1", date, checkIn, checkOut: "19:00", autoClosed: false, correctedStatus: null, correctionReason: null });
  const dates = ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06"];
  const run = (records: AttRecord[], reg = new Set<string>()) => evaluateMonth({ policy: DEFAULT_POLICY, empId: "E1", dates, records, regularizedDates: reg, leaveDates: new Set(), today: "2026-12-01" }).days;
  it("allows only 3 grace check-ins (within 15 min) per month", () => {
    const d = run(dates.map((x) => R(x, "10:10")));
    expect([...d.values()].map((v) => v.status)).toEqual(["Present", "Present", "Present", "Late", "Late"]);
  });
  it("marks check-in beyond 15 minutes Late even with grace left", () => {
    expect(run([R("2026-11-02", "10:16")]).get("2026-11-02")?.status).toBe("Late");
  });
  it("approved regularization clears Late", () => {
    expect(run([R("2026-11-02", "10:40")], new Set(["2026-11-02"])).get("2026-11-02")?.status).toBe("Present");
  });
  it("proposes 1 LOP day for absence and 0.5 for unregularized late", () => {
    const d = run([R("2026-11-02", "10:40")]);
    const p = proposeLop(d, new Set());
    expect(p.find((x) => x.date === "2026-11-02")?.days).toBe(0.5);
    expect(p.find((x) => x.date === "2026-11-03")?.days).toBe(1);
  });
  it("skips LOP while a regularization is pending", () => {
    expect(proposeLop(run([]), new Set(dates))).toHaveLength(0);
  });
});
