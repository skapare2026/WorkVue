import { describe, expect, it } from "vitest";
import { nativeGpsAvailability, type NativeHealth } from "@/lib/native-gps";

const health: NativeHealth = { installationId: "00000000-0000-4000-8000-000000000000", deviceName: "Test phone", permission: "background", running: false, pendingCount: 0, gpsAvailable: true, locationEnabled: true };

describe("native GPS capability reporting", () => {
  it("does not equate the native bridge with a connected GPS session", () => {
    expect(nativeGpsAvailability(health)).toMatchObject({ label: "GPS available", usable: true });
    expect(nativeGpsAvailability(health).detail).toContain("does not mean tracking is connected or active");
  });
  it("reports missing GPS hardware even when the plugin is installed", () => {
    expect(nativeGpsAvailability({ ...health, gpsAvailable: false })).toMatchObject({ label: "GPS hardware unavailable", usable: false });
  });
  it("reports the Android location-services switch separately from permission", () => {
    expect(nativeGpsAvailability({ ...health, locationEnabled: false })).toMatchObject({ label: "Location services off", usable: false });
  });
  it("distinguishes foreground-only permission from background availability", () => {
    expect(nativeGpsAvailability({ ...health, permission: "foreground" }).label).toBe("GPS available · foreground only");
    expect(nativeGpsAvailability({ ...health, permission: "required" }).label).toBe("GPS permission required");
  });
  it("requires an app update instead of inventing hardware status on older builds", () => {
    const old = { ...health }; delete old.gpsAvailable; delete old.locationEnabled;
    expect(nativeGpsAvailability(old)).toMatchObject({ label: "GPS check needs app update", usable: true });
    expect(nativeGpsAvailability(null).usable).toBe(false);
  });
});
