import { describe, expect, it } from "vitest";
import { cashBalance, csvCell, workingDays } from "@/lib/demo-view";

describe("interactive demo rules", () => {
  it("excludes Sundays from sample leave days", () => {
    expect(workingDays("2026-11-07", "2026-11-09")).toBe(2);
  });
  it("keeps the ₹5,000 advance less a ₹1,250 expense at ₹3,750", () => {
    const rows = [
      { kind: "advance", amount: "5000" },
      { kind: "expense", amount: "1250" },
    ] as never;
    expect(cashBalance(rows).balance).toBe(3750);
  });
  it("neutralizes spreadsheet formulas in demo exports", () => {
    expect(csvCell("=1+1")).toBe("\"'=1+1\"");
    expect(csvCell(5000)).toBe("5000");
  });
});
