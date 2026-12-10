import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/hooks/use-my-roles";
import { useGpsSettings, useMySession, useRefreshGps } from "@/lib/gps-db";
import { classifyGeoError, GEO_ERROR_TEXT } from "@/lib/geo";
import { connectNativeGps, hasNativeGps, stopNativeGps } from "@/lib/native-gps";
import { gpsWindowContains } from "@/lib/tracking-health";

/** Foreground-only tracking: runs while a checked-in session is active AND this tab is open. Not background GPS. */
export function GpsTracker() {
  const me = useMyRoles();
  const s = useGpsSettings();
  const sess = useMySession(me.employeeId);
  const refresh = useRefreshGps();
  const [state, setState] = useState<{ last?: string; err?: string }>({});
  const [native, setNative] = useState(false);
  const [privacyAllowed, setPrivacyAllowed] = useState(false);
  const lastSent = useRef(0);
  const active = !!sess.data && !!s.data?.settings?.enabled && privacyAllowed;
  const intervalMs = (s.data?.settings?.interval_minutes ?? 3) * 60000;

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      const { data, error } = await supabase.rpc("gps_privacy_permitted");
      if (cancelled) return;
      const allowed = !error && data === true;
      setPrivacyAllowed(allowed);
      if (!allowed) { await stopNativeGps(); refresh(); }
    };
    void check();
    const timer = window.setInterval(() => void check(), 30000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [me.employeeId]);

  useEffect(() => {
    setNative(hasNativeGps());
    if (!hasNativeGps()) return;
    if (!active) { void stopNativeGps(); return; }
    const sync = () => void connectNativeGps().catch((e: unknown) => setState({ err: e instanceof Error ? e.message : "Native GPS unavailable" }));
    sync(); const timer = window.setInterval(sync, 60000);
    return () => { window.clearInterval(timer); void stopNativeGps(); };
  }, [sess.data?.id, active]);

  useEffect(() => {
    const stopOnSignOut = supabase.auth.onAuthStateChange((event) => { if (event === "SIGNED_OUT") void stopNativeGps(); });
    return () => stopOnSignOut.data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (hasNativeGps()) return;
    if (!active || !("geolocation" in navigator)) return;
    const session = sess.data;
    if (!session?.authorized_until || session.ended_at) return;
    const stopAt = session.authorized_until;
    const remaining = Date.parse(stopAt) - Date.now();
    if (remaining <= 0) return;
    let stopped = false;
    let watchId: number | undefined;
    const stop = () => { stopped = true; if (watchId !== undefined) navigator.geolocation.clearWatch(watchId); };
    const id = navigator.geolocation.watchPosition(async (p) => {
      const capture = new Date(p.timestamp).toISOString();
      if (stopped || !gpsWindowContains(new Date().toISOString(), session.started_at, stopAt, session.ended_at)) { stop(); return; }
      if (!gpsWindowContains(capture, session.started_at, stopAt, session.ended_at)) return;
      if (Date.now() - lastSent.current < intervalMs) return;
      lastSent.current = Date.now();
      const { data, error } = await supabase.rpc("record_location", { _lat: p.coords.latitude, _lng: p.coords.longitude, _accuracy: p.coords.accuracy, _captured_at: new Date(p.timestamp).toISOString(), _source: "web" });
      if (error) { setState({ err: error.message }); return; }
      const r = data as { stored?: boolean; stop?: boolean };
      if (r.stored) setState({ last: new Date().toLocaleTimeString() });
      if (r.stop) { stop(); refresh(); }
    }, (e) => {
      const msg = GEO_ERROR_TEXT[classifyGeoError(e.code)];
      setState((x) => ({ ...x, err: msg }));
      void supabase.rpc("report_tracking_error", { _error: msg });
    }, { enableHighAccuracy: true, maximumAge: 30000, timeout: 60000 });
    watchId = id;
    if (stopped) navigator.geolocation.clearWatch(id);
    const deadline = window.setTimeout(() => { stop(); refresh(); }, remaining);
    return () => { stop(); window.clearTimeout(deadline); };
  }, [active, intervalMs, sess.data?.id, sess.data?.authorized_until]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!active) return null;
  return (
    <span title={s.data?.settings?.notice} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${state.err ? "bg-destructive/15 text-destructive" : "bg-accent/15 text-accent"}`}>
      <MapPin className="size-3.5 animate-pulse" />
      <span>{state.err ? "Location issue" : native ? "Mobile location session" : `Location on${state.last ? ` · ${state.last}` : ""}`}</span>
    </span>
  );
}
