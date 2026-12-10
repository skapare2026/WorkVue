import { createFileRoute, Link } from "@tanstack/react-router";
import { MarketingShell, SectionTitle } from "@/components/marketing";
import { Button } from "@/components/ui/button";
import { ANDROID_PACKAGE, ANDROID_RELEASE, PLAY_STORE_NAME, verifiedRelease } from "@/lib/android-release";

export const Route = createFileRoute("/download-android")({
  head: () => ({ meta: [{ title: "Download the WORKVUE Android app" }, { name: "description", content: "Install the WORKVUE Android app for GPS attendance, leave, claims and work notifications." }] }),
  component: DownloadAndroid,
});

const STEPS = [
  "On your Android phone, open this page in Chrome and tap Download APK.",
  "When Android warns about installing apps, open Settings and allow Chrome to install unknown apps for this one install.",
  "Open the downloaded file and tap Install.",
  "Open WORKVUE and sign in with your existing company login. You'll land in your own organization automatically.",
  "When asked, allow location (choose “Allow all the time” only if your company uses field tracking) and notifications.",
  "Afterwards, turn “Install unknown apps” back off for Chrome.",
];

function DownloadAndroid() {
  const release = verifiedRelease(ANDROID_RELEASE);
  return <MarketingShell>
    <section className="mx-auto max-w-3xl px-4 py-16">
      <SectionTitle eyebrow="Android app" title={PLAY_STORE_NAME} desc="GPS attendance, geo-fenced check-in, leave, claims with receipt photos and work notifications — using the same login as the website." />
      <div className="mt-8 rounded-xl border bg-card p-6">
        {release ? <>
          <div className="text-sm text-muted-foreground">Version {release.versionName} · {(release.sizeBytes / 1_048_576).toFixed(1)} MB · Android {release.minAndroid}+ · verified {release.verifiedOn}</div>
          <Button asChild size="lg" className="mt-4"><a href={release.url} download>Download APK</a></Button>
          <p className="mt-4 break-all text-xs text-muted-foreground">SHA-256: {release.sha256}</p>
        </> : <>
          <div className="font-semibold">Coming soon</div>
          <p className="mt-2 text-sm text-muted-foreground">The Android app is in testing and no verified download is available yet. Until then, employees can use WORKVUE in their phone's browser with the same login.</p>
          <Button asChild variant="outline" className="mt-4"><Link to="/auth">Open WORKVUE in the browser</Link></Button>
        </>}
      </div>
      <h2 className="mt-12 font-display text-2xl font-bold">How to install</h2>
      <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-muted-foreground">{STEPS.map((s) => <li key={s}>{s}</li>)}</ol>
      <p className="mt-6 text-xs text-muted-foreground">App ID {ANDROID_PACKAGE} · Developer Skapare Group. Location is collected only while you're checked in during authorized working hours, with a visible notification; see the <Link to="/gps-privacy" className="underline">GPS privacy notice</Link>.</p>
    </section>
  </MarketingShell>;
}
