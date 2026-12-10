import { describe, expect, it } from "vitest";
import { ANDROID_RELEASE, verifiedRelease, type AndroidRelease } from "@/lib/android-release";

const ok: AndroidRelease = { versionName: "1.0.0", versionCode: 1001, url: "https://downloads.skapare.app/workvue-1.0.0.apk", sha256: "a".repeat(64), sizeBytes: 10_000_000, verifiedOn: "2026-12-12", minAndroid: "7.0" };
describe("Android download link", () => {
  it("stays hidden while no verified APK exists", () => { expect(verifiedRelease(ANDROID_RELEASE)).toBeNull(); });
  it("shows a complete verified release", () => { expect(verifiedRelease(ok)).toEqual(ok); });
  it("hides releases without a valid checksum", () => { expect(verifiedRelease({ ...ok, sha256: "abc" })).toBeNull(); });
  it("hides non-HTTPS or non-APK links", () => {
    expect(verifiedRelease({ ...ok, url: "http://downloads.skapare.app/a.apk" })).toBeNull();
    expect(verifiedRelease({ ...ok, url: "https://downloads.skapare.app/a.zip" })).toBeNull();
  });
  it("hides releases without a device verification date", () => { expect(verifiedRelease({ ...ok, verifiedOn: "" })).toBeNull(); });
});
