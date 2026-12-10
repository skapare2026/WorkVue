/** Fill in ONLY after a Codemagic release APK was built, signature-verified and installed on a test phone. */
export type AndroidRelease = { versionName: string; versionCode: number; url: string; sha256: string; sizeBytes: number; verifiedOn: string; minAndroid: string };

export const ANDROID_RELEASE: AndroidRelease | null = null;

export const PLAY_STORE_NAME = "WORKVUE – HR & Workforce";
export const ANDROID_PACKAGE = "com.skapare.workvue";

/** A download link is shown only for a complete, HTTPS, checksummed, device-verified release. */
export function verifiedRelease(r: AndroidRelease | null): AndroidRelease | null {
  if (!r) return null;
  let url: URL;
  try { url = new URL(r.url); } catch { return null; }
  if (url.protocol !== "https:" || !url.pathname.endsWith(".apk")) return null;
  if (!/^[a-f0-9]{64}$/.test(r.sha256)) return null;
  if (!r.versionName || !Number.isInteger(r.versionCode) || r.versionCode < 1 || r.sizeBytes <= 0) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.verifiedOn)) return null;
  return r;
}
