import { describe, expect, it } from "vitest";
import { shouldCaptureLocation, spreadsheetCell, validateOffice } from "@/lib/geofence-rules";
const office = { name: "Office", lat: "12.9716", lng: "77.5946", radius: "50" };
describe("geo-fencing rules", () => {
  it("accepts the requested 50 metre minimum", () => expect(validateOffice(office)).toBeNull());
  it("accepts the requested 1,000 metre maximum", () => expect(validateOffice({ ...office, radius: "1000" })).toBeNull());
  it("rejects radii below 50 metres", () => expect(validateOffice({ ...office, radius: "49" })).not.toBeNull());
  it("rejects radii above 1,000 metres", () => expect(validateOffice({ ...office, radius: "1001" })).not.toBeNull());
  it("rejects missing coordinates rather than converting them to zero", () => expect(validateOffice({ ...office, lat: "" })).not.toBeNull());
  it("does not request location when both organization features are disabled", () => expect(shouldCaptureLocation({ enabled: false, geofence_enforced: false }, true, true)).toBe(false));
  it("supports independent geofencing without continuous tracking", () => expect(shouldCaptureLocation({ enabled: false, geofence_enforced: true }, true, true)).toBe(true));
  it("never requests another employee's location", () => expect(shouldCaptureLocation({ enabled: true, geofence_enforced: true }, false, true)).toBe(false));
  it("does not request location when privacy authorization is denied", () => expect(shouldCaptureLocation({ enabled: true, geofence_enforced: true }, true, false)).toBe(false));
  it("neutralizes spreadsheet formula injection", () => expect(spreadsheetCell("=HYPERLINK(\"bad\")")).toBe("'=HYPERLINK(\"bad\")"));
});