import { lazy, Suspense, useMemo, useState } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { Download, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Inp, Lbl, Sel, Tag } from "@/components/kit";
import { todayISO, useHR } from "@/lib/hr-store";
import { useGpsSettings, useTracking } from "@/lib/gps-db";
import { NativeDeviceStatus } from "@/components/gps-settings";
import { routeDistanceM } from "@/lib/geo";
import { trackingCsv, trackingStatus } from "@/lib/tracking-health";

const LocationMap = lazy(() => import("@/components/location-map"));
const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

export function FieldTracking() {
  const st = useHR(); const T = todayISO();
  const [date, setDate] = useState(T);
  const [employee, setEmployee] = useState("all");
  const q = useTracking(date); const s = useGpsSettings();
  const cfg = s.data?.settings; const fences = s.data?.fences ?? [];
  const name = (id: string) => q.data?.employees.find((e) => e.id === id)?.name ?? st.employees.find((e) => e.id === id)?.name ?? id;
  const rows = useMemo(() => {
    const ids = [...new Set([...(q.data?.employees ?? []).map((x) => x.id), ...(q.data?.sessions ?? []).map((x) => x.employee_id), ...(q.data?.points ?? []).map((p) => p.employee_id)])];
    return ids.map((id, i) => {
      const pts = (q.data?.points ?? []).filter((p) => p.employee_id === id);
      const sess = q.data?.sessions.find((x) => x.employee_id === id);
      const last = pts[pts.length - 1];
      const device = q.data?.devices.find((x) => x.employee_id === id && (!sess?.device_id || x.id === sess.device_id));
      const now = q.data?.fetchedAt ?? 0;
      const status = trackingStatus(device, sess, cfg?.signal_timeout_minutes ?? 15, now);
      const open = !!sess && !sess.ended_at && !!sess.authorized_until && now < Date.parse(sess.authorized_until);
      const fresh = !!last && now - Date.parse(last.captured_at) <= (cfg?.signal_timeout_minutes ?? 15) * 60000;
      const visits = [...new Set(pts.filter((p) => p.geofence_id).map((p) => fences.find((f) => f.id === p.geofence_id)?.name ?? "Site"))];
      const exceptions: string[] = [];
      if (open && !fresh) exceptions.push("Missing updates");
      if (sess?.last_error) exceptions.push(sess.last_error);
      if (pts.some((p) => p.low_accuracy)) exceptions.push(`${pts.filter((p) => p.low_accuracy).length} low-accuracy`);
      if (!pts.some((p) => p.kind === "check_in")) exceptions.push("No check-in location");
      return { id, color: COLORS[i % COLORS.length] ?? "var(--accent)", pts, sess, device, status, open, fresh, last, visits, exceptions, km: routeDistanceM(pts.map((p) => ({ lat: p.lat, lng: p.lng, accuracy: p.accuracy_m })), cfg?.accuracy_threshold_m ?? 100) / 1000 };
    });
  }, [q.data, fences, cfg]);
  const filtered = rows.filter((r) => employee === "all" || r.id === employee);
  const people = filtered.map((r) => ({ id: r.id, name: name(r.id), color: r.color, route: r.pts.map((p) => ({ lat: p.lat, lng: p.lng, at: p.captured_at, accuracy: p.accuracy_m, kind: p.kind })) }));
  const counts = [["Total field employees", rows.length], ["Actively tracking", rows.filter((r) => r.open && r.fresh && (r.status === "Tracking active" || r.status === "Browser tracking only")).length], ["GPS unavailable / stale", rows.filter((r) => r.open && (!r.fresh || r.status === "GPS signal unavailable")).length], ["Checked out", rows.filter((r) => r.sess?.end_reason === "check_out").length]] as const;
  const exportReport = () => {
    const csv = trackingCsv([["employee", "date", "device type", "permission", "connection status", "check-in IST", "checkout IST", "capture time IST", "received time", "kind", "latitude", "longitude", "accuracy metres", "estimated route km"], ...filtered.flatMap((r) => r.pts.map((p) => [name(r.id), date, r.device?.device_os ?? "Browser", r.device?.permission ?? "Browser permission", r.status, q.data?.attendance.find((a) => a.employee_id === r.id)?.check_in ?? "", q.data?.attendance.find((a) => a.employee_id === r.id)?.check_out ?? "", new Date(p.captured_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }), p.recorded_at, p.kind, p.lat, p.lng, p.accuracy_m, r.km]))]);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `workvue-tracking-${date}.csv`; a.click(); URL.revokeObjectURL(url);
  };
  const pointLabel = (p: typeof rows[number]["last"]) => p ? `${new Date(p.captured_at).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })} · ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}` : "—";
  return (
    <section className="space-y-4 border-t pt-5" aria-label="Live field tracking">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-display text-xl font-semibold">Live field tracking</h2><p className="text-xs text-muted-foreground">Authorized employees · {cfg?.interval_minutes ?? 3}-minute target updates · {cfg?.signal_timeout_minutes ?? 15}-minute signal timeout</p></div><div className="flex gap-2"><Button variant="outline" size="icon" aria-label="Refresh tracking" title="Refresh tracking" onClick={() => void q.refetch()}><RefreshCw /></Button><Button variant="outline" size="sm" disabled={q.isError || !filtered.some((r) => r.pts.length)} onClick={exportReport}><Download />Export report</Button></div></div>
      <NativeDeviceStatus />
      <div className="grid gap-3 sm:grid-cols-2"><Lbl label="Tracking date (IST)"><Inp type="date" aria-label="Tracking date" value={date} max={T} onChange={(e) => setDate(e.target.value)} /></Lbl><Lbl label="Employee"><Sel aria-label="Tracking employee" value={employee} onChange={(e) => setEmployee(e.target.value)} options={[["all", "All authorized employees"], ...rows.map((r) => [r.id, name(r.id)] as [string, string])]} /></Lbl></div>
      {q.isError && <p role="alert" className="text-sm text-destructive">Tracking could not be loaded. Refresh to try again.</p>}
      {q.isLoading ? <p className="text-sm text-muted-foreground">Loading tracking…</p> : <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{counts.map(([label, n]) => <div key={label} className="border-l-2 border-accent pl-3"><p className="text-xs text-muted-foreground">{label}</p><p className="text-2xl font-semibold tabular-nums">{q.isError ? "—" : n}</p></div>)}</div>}
      <div className="mt-3">
        <ClientOnly fallback={<div className="h-[420px] rounded-md border bg-muted" />}>
          <Suspense fallback={<div className="h-[420px] rounded-md border bg-muted" />}><LocationMap people={people} fences={fences} /></Suspense>
        </ClientOnly>
      </div>
      <p className="text-sm text-muted-foreground">Browser tracking works while the employee is checked in, within shift hours, and has the WORKVUE page open. Reliable background tracking requires the WORKVUE mobile application for Android or iOS.</p>
      <p className="text-xs text-muted-foreground">Distance is a straight-line estimate between usable fixes, not mileage or a reimbursement measure. Native service timing is subject to operating-system restrictions.</p>
      {!filtered.length && !q.isLoading && !q.isError && <p className="text-sm text-muted-foreground">No authorized field employees or locations for this date.</p>}
      {!!filtered.length && <div className="overflow-x-auto"><table className="w-full min-w-[1350px] text-sm [&_th]:whitespace-nowrap [&_th]:px-3 [&_th]:py-3 [&_td]:px-3 [&_td]:py-3">
        <thead className="text-left text-xs text-muted-foreground"><tr><th className="p-2">Employee</th><th>Device type</th><th>GPS permission</th><th>Device status (now)</th><th>Last synchronized GPS</th><th>Accuracy</th><th>Estimated distance</th><th>Attendance (IST)</th><th>Check-in location</th><th>Checkout location</th><th>Exceptions</th></tr></thead>
        <tbody className="divide-y">{filtered.map((r) => <tr key={r.id}>
          <td className="p-2 font-medium">{name(r.id)}<p className="text-xs font-normal text-muted-foreground">{r.device?.name ?? "No registered device"}</p></td>
          <td>{r.device ? (r.device.device_os === "ios" ? "iPhone" : "Android") : r.sess?.source === "web" || r.pts.length ? "Browser" : "—"}</td>
          <td className="text-xs">{r.device?.permission ?? (r.pts.length ? "Browser location granted" : "Not verified")}</td>
          <td className="p-2"><Tag>{r.status}</Tag>{r.device && <p className="mt-1 text-xs text-muted-foreground">{r.device.pending_count} pending · Last contact {new Date(r.device.last_seen_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</p>}</td>
          <td>{r.last ? <><span>{new Date(r.last.captured_at).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })} IST</span><p className="text-xs text-muted-foreground">Synced {new Date(r.last.recorded_at).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })} IST</p></> : "—"}</td>
          <td>{r.last ? `±${Math.round(r.last.accuracy_m)} m` : "—"}</td>
          <td>{r.km.toFixed(2)} km</td>
          <td className="text-xs">In: {q.data?.attendance.find((a) => a.employee_id === r.id)?.check_in?.slice(0,5) ?? "—"}<br />Out: {q.data?.attendance.find((a) => a.employee_id === r.id)?.check_out?.slice(0,5) ?? "—"}</td>
          <td className="text-xs">{pointLabel(r.pts.find((p) => p.kind === "check_in"))}</td>
          <td className="text-xs">{pointLabel(r.pts.find((p) => p.kind === "check_out"))}</td>
          <td className="text-xs">{r.exceptions.length ? r.exceptions.map((x) => <span key={x} className="mr-1"><Tag>{x}</Tag></span>) : "None"}</td>
        </tr>)}</tbody></table></div>}
    </section>
  );
}
