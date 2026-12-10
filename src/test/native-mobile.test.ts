import { describe, expect, it } from "vitest";
import config from "../../capacitor.config";
import { nativeNotificationPath } from "@/lib/native-mobile";

describe("Android deployment security", () => {
  it("uses the requested immutable application identity", () => { expect(config.appId).toBe("com.skapare.workvue"); expect(config.appName).toBe("WORKVUE"); });
  it("uses secure company login without mixed content", () => { expect(config.server?.url).toBe("https://skapare.app/auth"); expect(config.server?.cleartext).toBe(false); expect(config.android?.allowMixedContent).toBe(false); });
  it("opens only known protected destinations from notification data", () => { expect(nativeNotificationPath("/claims")).toBe("/claims"); expect(nativeNotificationPath("/attendance")).toBe("/attendance"); });
  it("rejects external redirects and privileged notification destinations", () => { expect(nativeNotificationPath("https://evil.example")).toBeNull(); expect(nativeNotificationPath("//evil.example")).toBeNull(); expect(nativeNotificationPath("/super-admin")).toBeNull(); expect(nativeNotificationPath({ path: "/claims" })).toBeNull(); });
});
