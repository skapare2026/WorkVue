import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Inp, Lbl, Panel, Tag } from "@/components/kit";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/hooks/use-my-roles";
import { useGpsSettings, useMyDeviceStatus, useMySession, useRefreshGps, type GpsSettings } from "@/lib/gps-db";
import { GEO_ERROR_TEXT, type GeoErrorCode } from "@/lib/geo";
import { testGps } from "@/lib/gps";
import { trackingStatus } from "@/lib/tracking-health";
import { connectNativeGps, getNativeGpsHealth, hasNativeGps, nativeGpsAvailability, nativePlatform, type NativeHealth } from "@/lib/native-gps";

const CATS: [string, string][] = [["field_executive", "Field Executive"], ["wfh", "Work From Home"], ["office", "Office Employee"], ["manager", "Manager"]];

export function GpsTestButton() {
  const s = useGpsSettings(); const refresh = useRefreshGps(); const [busy, setBusy] = useState(false);
  return <Button size="sm" variant="secondary" disabled={busy || !s.data?.settings} onClick={async () => {
    setBusy(true);
    const cfg = s.data?.settings;
    if (!cfg) { setBusy(false); return; }
    const r = await testGps(cfg.company_id, cfg.accuracy_threshold_m);
    setBusy(false); refresh();
    if (r.ok && r.fix.ok) toast.success(`GPS working · accuracy ±${Math.round(r.fix.accuracy)} m`);
    else toast.error(GEO_ERROR_TEXT[r.code as GeoErrorCode] + (r.fix.ok ? ` Best reading: ±${Math.round(r.fix.accuracy)} m; limit: ${cfg.accuracy_threshold_m} m. Move near a window or into open sky, turn on precise location, then retry.` : ""));
  }}>{busy ? "Checking accuracy…" : "Test GPS connection"}</Button>;
}

/** Status shown only from a verified capture: last test or last stored point. */
export function useGpsStatus(): "Location tested" | "Disabled" | "Error" | "Not Tested" {
  const s = useGpsSettings();
  if (!s.data?.settings) return "Not Tested";
  if (!s.data.settings.enabled) return "Disabled";
  const t = s.data.tests[0];
  return !t ? "Not Tested" : t.ok ? "Location tested" : "Error";
}

function PlatformDeviceStatus({ platform }: { platform: "android" | "ios" }) {
  const me = useMyRoles(); const cfg = useGpsSettings(); const device = useMyDeviceStatus(me.employeeId, platform); const session = useMySession(me.employeeId, true);
  const [native, setNative] = useState(false); const [health, setHealth] = useState<NativeHealth | null>(null);
  useEffect(() => {
    const available = hasNativeGps() && nativePlatform() === platform; setNative(available);
    if (available) void getNativeGpsHealth().then(setHealth).catch(() => setHealth(null));
  }, [platform]);
  const availability = native ? nativeGpsAvailability(health) : null;
  const matchingSession = session.data?.source === platform || session.data?.source === "web" ? session.data : undefined;
  const remoteStatus = device.isError || session.isError ? "Status unavailable" : me.loading || (me.employeeId && (device.isLoading || session.isLoading)) ? "Checking device…" : trackingStatus(device.data ?? undefined, matchingSession, cfg.data?.settings?.signal_timeout_minutes ?? 15, Date.now());
  const status = availability && availability.label !== "GPS available" ? availability.label : remoteStatus;
  return <div className="flex flex-wrap items-center gap-2 text-xs"><span>{platform === "ios" ? "iPhone GPS" : "Android GPS"}</span><Tag>{status}</Tag>{native && <Button size="sm" variant="outline" disabled={availability?.usable === false} onClick={async () => { try { await connectNativeGps(true); setHealth(await getNativeGpsHealth()); await device.refetch(); await session.refetch(); toast.success("Device health updated"); } catch (error) { toast.error(error instanceof Error ? error.message : "Device connection failed"); } }}>Verify device permissions</Button>}{availability && <span className="w-full text-muted-foreground">{availability.detail}</span>}</div>;
}
export function NativeDeviceStatus() { return <div className="flex flex-wrap gap-3"><PlatformDeviceStatus platform="android" /><PlatformDeviceStatus platform="ios" /></div>; }

export function GpsSettingsPanel() {
  const me = useMyRoles(); const s = useGpsSettings(); const refresh = useRefreshGps();
  const [f, setF] = useState<GpsSettings | null>(null);
  const [fence, setFence] = useState({ name: "", kind: "site", lat: "", lng: "", radius_m: "200" });
  useEffect(() => { if (s.data?.settings) setF(s.data.settings); }, [s.data?.settings]);
  const status = useGpsStatus();
  if (!f) return <Panel title="GPS Integration"><p className="text-sm text-muted-foreground">Loading…</p></Panel>;
  const hr = me.isHR;
  const toggle = (key: "tracked_categories" | "checkin_categories", c: string) => setF({ ...f, [key]: f[key].includes(c) ? f[key].filter((x) => x !== c) : [...f[key], c] });
  const save = async () => {
    if (!Number.isInteger(f.interval_minutes) || f.interval_minutes < 2 || f.interval_minutes > 5) { toast.error("Tracking frequency must be 2 to 5 minutes"); return; }
    const { company_id, ...rest } = f;
    const { error } = await supabase.from("gps_settings").update({ ...rest, updated_at: new Date().toISOString() }).eq("company_id", company_id);
    if (error) toast.error(error.message); else { toast.success("GPS settings saved"); refresh(); }
  };
  const addFence = async () => {
    const lat = Number(fence.lat), lng = Number(fence.lng), r = Number(fence.radius_m);
    if (!fence.name.trim() || !isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) { toast.error("Enter a name and valid latitude/longitude."); return; }
    const { error } = await supabase.from("geofences").insert({ company_id: f.company_id, name: fence.name.trim(), kind: fence.kind, lat, lng, radius_m: r });
    if (error) toast.error(error.message); else { setFence({ name: "", kind: "site", lat: "", lng: "", radius_m: "200" }); refresh(); }
  };
  const last = s.data?.tests[0];
  return (
    <Panel title="GPS Integration" className="lg:col-span-2" action={<Tag>{status}</Tag>}>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" disabled={!hr} checked={f.enabled} onChange={(e) => setF({ ...f, enabled: e.target.checked })} /> GPS tracking enabled</label>
          <div className="grid grid-cols-3 gap-2">
            <Lbl label="Interval (min)"><Inp type="number" min={2} max={5} disabled={!hr} value={f.interval_minutes} onChange={(e) => setF({ ...f, interval_minutes: Number(e.target.value) })} /></Lbl>
            <Lbl label="Accuracy limit (m)"><Inp type="number" min={5} max={5000} disabled={!hr} value={f.accuracy_threshold_m} onChange={(e) => setF({ ...f, accuracy_threshold_m: Number(e.target.value) })} /></Lbl>
            <Lbl label="Keep for (days)"><Inp type="number" min={7} max={730} disabled={!hr} value={f.retention_days} onChange={(e) => setF({ ...f, retention_days: Number(e.target.value) })} /></Lbl>
          </div>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" disabled={!hr} checked={f.tracking_start === null} onChange={(e) => setF({ ...f, tracking_start: e.target.checked ? null : "10:00", tracking_end: e.target.checked ? null : "19:00" })} />Use this organization's attendance working hours</label>
          {f.tracking_start !== null && <div className="grid grid-cols-2 gap-2"><Lbl label="GPS start (IST)"><Inp type="time" disabled={!hr} value={f.tracking_start.slice(0,5)} onChange={(e) => setF({ ...f, tracking_start: e.target.value })} /></Lbl><Lbl label="GPS end (IST)"><Inp type="time" disabled={!hr} value={f.tracking_end?.slice(0,5) ?? ""} onChange={(e) => setF({ ...f, tracking_end: e.target.value })} /></Lbl></div>}
          <Lbl label="GPS signal timeout (minutes)"><Inp type="number" min={2} max={120} disabled={!hr} value={f.signal_timeout_minutes} onChange={(e) => setF({ ...f, signal_timeout_minutes: Number(e.target.value) })} /></Lbl>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" disabled={!hr} checked={f.manager_access} onChange={(e) => setF({ ...f, manager_access: e.target.checked })} />Allow direct managers to view their employees' locations</label>
          <div><p className="text-xs font-medium">Continuous tracking while checked in</p>{CATS.map(([k, l]) => <label key={k} className="mr-3 inline-flex items-center gap-1 text-xs"><input type="checkbox" disabled={!hr} checked={f.tracked_categories.includes(k)} onChange={() => toggle("tracked_categories", k)} />{l}</label>)}</div>
          <div><p className="text-xs font-medium">Location required at check-in/out (else HR regularization is raised)</p>{CATS.map(([k, l]) => <label key={k} className="mr-3 inline-flex items-center gap-1 text-xs"><input type="checkbox" disabled={!hr} checked={f.checkin_categories.includes(k)} onChange={() => toggle("checkin_categories", k)} />{l}</label>)}</div>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" disabled={!hr} checked={f.geofence_enforced} onChange={(e) => setF({ ...f, geofence_enforced: e.target.checked })} /> Office employees outside every geofence get a regularization request</label>
          <Lbl label="Employee tracking notice"><textarea className="min-h-20 w-full rounded-md border bg-background p-2 text-xs" disabled={!hr} value={f.notice} onChange={(e) => setF({ ...f, notice: e.target.value })} /></Lbl>
          <p className="text-xs text-muted-foreground">GPS hours apply only to this organization. Locations captured outside the shift or after checkout are refused; valid offline records from inside the original session can synchronize later. HR and employees retain their authorized access.</p>
          {hr && <div className="flex flex-wrap gap-2"><Button size="sm" onClick={save}>Save GPS settings</Button><Button size="sm" variant="outline" onClick={async () => { const { data, error } = await supabase.rpc("purge_old_locations"); if (error) toast.error(error.message); else toast.success(`${data} old location records deleted`); }}>Apply retention now</Button></div>}
        </div>
        <div className="space-y-3 text-sm">
          <div className="rounded-md border p-3">
            <p className="text-xs font-medium">Diagnostics</p>
            <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
              <li>Secure page: {typeof window !== "undefined" && window.isSecureContext ? "Yes" : "No"}</li>
              <li>Browser location support: {typeof navigator !== "undefined" && "geolocation" in navigator ? "Yes" : "No"}</li>
              <li>Last test: {last ? `${new Date(last.created_at).toLocaleString()} · ${last.ok ? "OK" : last.error_code}${last.accuracy_m ? ` · ±${Math.round(last.accuracy_m)} m` : ""}` : "never"}</li>
              {last?.error_code === "low_accuracy" && <li className="rounded bg-muted p-2 text-foreground">The last reading was ±{Math.round(last.accuracy_m ?? 0)} m; your limit is {f.accuracy_threshold_m} m. Move near a window or into open sky, turn on precise location, and run the test again. The test retries for up to 30 seconds and keeps the best reading.</li>}
              <li><NativeDeviceStatus /></li>
              <li>Biometric devices: Disabled (not required)</li>
            </ul>
            <div className="mt-2"><GpsTestButton /></div>
          </div>
          <div className="rounded-md border p-3">
            <p className="text-xs font-medium">Geofences (office & client sites)</p>
            <ul className="mt-1 divide-y text-xs">{(s.data?.fences ?? []).map((g) => <li key={g.id} className="flex items-center justify-between py-1">{g.name} · {g.kind} · {g.radius_m} m{hr && <Button size="sm" variant="ghost" className="text-destructive" onClick={async () => { await supabase.from("geofences").delete().eq("id", g.id); refresh(); }}>Remove</Button>}</li>)}</ul>
            {hr && <div className="mt-2 grid grid-cols-2 gap-2">
              <Inp placeholder="Name" value={fence.name} onChange={(e) => setFence({ ...fence, name: e.target.value })} />
              <select className="rounded-md border bg-background px-2 text-sm" value={fence.kind} onChange={(e) => setFence({ ...fence, kind: e.target.value })}><option value="office">Office</option><option value="site">Client site</option></select>
              <Inp placeholder="Latitude" value={fence.lat} onChange={(e) => setFence({ ...fence, lat: e.target.value })} />
              <Inp placeholder="Longitude" value={fence.lng} onChange={(e) => setFence({ ...fence, lng: e.target.value })} />
              <Inp placeholder="Radius (m)" value={fence.radius_m} onChange={(e) => setFence({ ...fence, radius_m: e.target.value })} />
              <Button size="sm" onClick={addFence}>Add geofence</Button>
            </div>}
          </div>
        </div>
      </div>
    </Panel>
  );
}
