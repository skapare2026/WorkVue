import { afterEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ native: false, plugin: true, web: { auth: { platform: "web" } }, android: { auth: { platform: "android" } }, vault: { get: vi.fn(async () => ({ value: "session-json" })), set: vi.fn(async () => {}), remove: vi.fn(async () => {}) } }));
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => state.native, getPlatform: () => "android", isPluginAvailable: () => state.plugin }, registerPlugin: () => state.vault }));
vi.mock("../integrations/supabase/client", () => ({ supabase: state.web }));
vi.mock("@supabase/supabase-js", () => ({ createClient: vi.fn(() => state.android) }));
import { createClient } from "@supabase/supabase-js";
import { supabase } from "../lib/native-backend";
afterEach(() => { state.native = false; state.plugin = true; });
describe("native session isolation", () => {
  it("preserves the existing browser authentication client", () => { expect(supabase.auth).toBe(state.web.auth); expect(createClient).not.toHaveBeenCalled(); });
  it("fails closed rather than storing native sessions insecurely when the plugin is missing", () => { state.native = true; state.plugin = false; expect(() => supabase.auth).toThrow("secure session plugin is unavailable"); });
  it("uses the device vault rather than browser storage for Android sessions", async () => {
    state.native = true; vi.stubEnv("VITE_SUPABASE_URL", "https://backend.example"); vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "public-key-for-unit-test");
    expect(supabase.auth).toBe(state.android.auth);
    const options = vi.mocked(createClient).mock.calls[0]?.[2];
    const storage = options?.auth?.storage;
    if (!storage) throw new Error("Native secure storage was not configured");
    expect(options?.auth?.storageKey).toBe("wv-native-session");
    expect(await storage.getItem("wv-native-session")).toBe("session-json");
    await storage.setItem("wv-native-session", "new-session-json"); await storage.removeItem("wv-native-session");
    expect(state.vault.set).toHaveBeenCalledWith({ key: "wv-native-session", value: "new-session-json" });
    expect(state.vault.remove).toHaveBeenCalledWith({ key: "wv-native-session" });
    vi.unstubAllEnvs();
  });
});
