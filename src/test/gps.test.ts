import { afterEach, describe, expect, it, vi } from "vitest";
import { captureAccuratePosition } from "@/lib/gps";

const reading = (accuracy: number) => ({ coords: { latitude: 12.9716, longitude: 77.5946, accuracy }, timestamp: Date.now() });

afterEach(() => vi.unstubAllGlobals());

describe("accurate GPS test capture", () => {
  it("keeps retrying after a poor reading and stops at one inside the limit", async () => {
    const clearWatch = vi.fn();
    const watchPosition = vi.fn((success: (p: ReturnType<typeof reading>) => void) => {
      success(reading(101));
      success(reading(42));
      return 7;
    });
    vi.stubGlobal("navigator", { geolocation: { watchPosition, clearWatch } });
    vi.stubGlobal("window", { isSecureContext: true, setTimeout, clearTimeout });

    const result = await captureAccuratePosition(100);
    expect(result).toMatchObject({ ok: true, accuracy: 42 });
    expect(clearWatch).toHaveBeenCalledWith(7);
  });

  it("returns the best reading when the retry period ends", async () => {
    const watchPosition = vi.fn((success: (p: ReturnType<typeof reading>) => void) => {
      success(reading(140));
      success(reading(101));
      return 8;
    });
    vi.stubGlobal("navigator", { geolocation: { watchPosition, clearWatch: vi.fn() } });
    vi.stubGlobal("window", { isSecureContext: true, setTimeout, clearTimeout });

    const result = await captureAccuratePosition(100, 5);
    expect(result).toMatchObject({ ok: true, accuracy: 101 });
  });

  it("stops immediately when location permission is denied", async () => {
    const watchPosition = vi.fn((_success: unknown, failure: (e: { code: number }) => void) => {
      failure({ code: 1 });
      return 9;
    });
    vi.stubGlobal("navigator", { geolocation: { watchPosition, clearWatch: vi.fn() } });
    vi.stubGlobal("window", { isSecureContext: true, setTimeout, clearTimeout });

    await expect(captureAccuratePosition(100)).resolves.toEqual({ ok: false, code: "denied" });
  });
});
