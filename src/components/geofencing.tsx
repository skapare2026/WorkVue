import { summarizeLocationExceptions } from "@/lib/location-summary.functions";
import { needsAiSummary } from "@/lib/location-exceptions";
import { lazy, Suspense, useState } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Inp, Lbl, Notice, Panel, Sel, Tag } from "@/components/kit";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/hooks/use-my-roles";
import { useGpsSettings } from "@/lib/gps-db";
import { useAttendanceLocations, useGeofenceAssignments, useRefreshGeofences } from "@/lib/geofence-db";
import { LOCATION_CATEGORIES, WEEKDAYS, spreadsheetCell, validateOffice } from "@/lib/geofence-rules";
import { capturePosition } from "@/lib/gps";
import { GEO_ERROR_TEXT } from "@/lib/geo";
import { saveAttendanceAddress } from "@/lib/geocode.functions";
import { todayISO } from "@/lib/hr-store";

const GeofenceMap = lazy(() => import("@/components/geofence-map"));
const LocationMap = lazy(() => import("@/components/location-map"));
const POLICIES: [string, string][] = [["review", "Allow and send to HR review"], ["block", "Block attendance"], ["allow", "Allow and record only"]];
const blank = { id: "", name: "", address: "", kind: "office", lat: "12.9716", lng: "77.5946", radius: "200", policy: "inherit" };

export function GeofencingTab() {
  const me = useMyRoles(); const s = useGpsSettings(); const a = useGeofenceAssignments(); const refresh = useRefreshGeofences();
  const [f, setF] = useState(blank); const [as, setAs] = useState({ employee: "", fence: "", days: [1, 2, 3, 4, 5, 6] });
  const cfg = s.data?.settings; const fences = s.data?.fences ?? []; const hr = me.isHR;
  const setting = async (patch: Record<string, unknown>) => {
    if (!cfg) return;
    const { error } = await supabase.from("gps_settings").update({ ...patch, updated_at: new Date().toISOString() }).eq("company_id", cfg.company_id);
    if (error) toast.error(error.message); else { toast.success("Geo-fencing settings saved"); refresh(); }
  };
  const saveOffice = async () => {
    const issue = validateOffice({ name: f.name, lat: f.lat, lng: f.lng, radius: f.radius }); if (issue) { toast.error(issue); return; }
    if (!cfg) return;
    const row = { name: f.name.trim(), address: f.address.trim() || null, kind: f.kind, lat: Number(f.lat), lng: Number(f.lng), radius_m: Number(f.radius), attendance_policy: f.policy };
    const { error } = f.id ? await supabase.from("geofences").update(row).eq("id", f.id) : await supabase.from("geofences").insert({ ...row, company_id: cfg.company_id });
    if (error) toast.error(error.message); else { toast.success(f.id ? "Office updated" : "Office added"); setF(blank); refresh(); }
  };
  const toggleOffice = async (id: string, active: boolean) => { const { error } = await supabase.from("geofences").update({ active }).eq("id", id); if (error) toast.error(error.message); else { toast.success(active ? "Office reactivated" : "Office deactivated"); refresh(); } };
  const assign = async () => {
    if (!cfg || !as.employee || !as.fence || !as.days.length) { toast.error("Choose an employee, location and at least one day."); return; }
    const { error } = await supabase.from("geofence_assignments").insert({ company_id: cfg.company_id, employee_id: as.employee, geofence_id: as.fence, weekdays: as.days, starts_on: todayISO() });
    if (error) toast.error(error.message.includes("duplicate") ? "This employee already has that location from today." : error.message); else { toast.success("Employee assigned"); refresh(); }
  };
  const endAssignment = async (id: string) => { const { error } = await supabase.from("geofence_assignments").update({ active: false }).eq("id", id); if (error) toast.error(error.message); else { toast.success("Assignment ended"); refresh(); } };
  const setMode = async (id: string, mode: string) => { const { error } = await supabase.from("employees").update({ attendance_location_mode: mode }).eq("id", id); if (error) toast.error(error.message); else { toast.success("Location policy updated"); refresh(); } };
  const useMine = async () => { const fix = await capturePosition(); if (!fix.ok) { toast.error(GEO_ERROR_TEXT[fix.code]); return; } setF({ ...f, lat: fix.lat.toFixed(6), lng: fix.lng.toFixed(6) }); toast.success(`Location captured · ±${Math.round(fix.accuracy)} m`); };
  if (s.isError) return <Notice>Geo-fencing is unavailable for this workspace or subscription.</Notice>;
  if (!cfg) return <p className="pt-3 text-sm text-muted-foreground">Loading geo-fencing…</p>;
  const emp = (id: string) => a.data?.employees.find((e) => e.id === id)?.name ?? id;
  const lat = Number(f.lat), lng = Number(f.lng), radius = Number(f.radius);
  return (
    <div className="space-y-4 pt-3">
      <Panel title="Organization policy" action={<Tag>{cfg.geofence_enforced ? "Geo-fencing on" : "Geo-fencing off"}</Tag>}>
        <div className="grid gap-3 text-sm md:grid-cols-3">
          <label className="flex items-center gap-2"><input type="checkbox" disabled={!hr} checked={cfg.geofence_enforced} onChange={(e) => void setting({ geofence_enforced: e.target.checked })} />Validate check-in and check-out against assigned locations</label>
          <Lbl label="Outside the geo-fence"><Sel aria-label="Outside geo-fence policy" disabled={!hr} value={cfg.geofence_policy} onChange={(e) => void setting({ geofence_policy: e.target.value })} options={POLICIES} /></Lbl>
          <div><p className="text-xs font-medium">Categories validated</p>{LOCATION_CATEGORIES.map(([k, l]) => <label key={k} className="mr-3 inline-flex items-center gap-1 text-xs"><input type="checkbox" disabled={!hr} checked={cfg.geofence_categories.includes(k)} onChange={() => void setting({ geofence_categories: cfg.geofence_categories.includes(k) ? cfg.geofence_categories.filter((x) => x !== k) : [...cfg.geofence_categories, k] })} />{l}</label>)}</div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Distances are checked on the server. Hybrid employees are validated only on their scheduled days. Outside-location exceptions never deduct salary automatically; HR decides through regularization.</p>
      </Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={f.id ? "Edit location" : "Add office, branch or project site"}>
          {hr ? <div className="space-y-3">
            <ClientOnly fallback={<div className="h-64 rounded-md border bg-muted" />}><Suspense fallback={<div className="h-64 rounded-md border bg-muted" />}>{Number.isFinite(lat) && Number.isFinite(lng) && <GeofenceMap lat={lat} lng={lng} radius={Number.isFinite(radius) ? radius : 200} onPick={(la, ln) => setF((x) => ({ ...x, lat: la.toFixed(6), lng: ln.toFixed(6) }))} />}</Suspense></ClientOnly>
            <p className="text-xs text-muted-foreground">Click the map to place the location, or enter coordinates.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Lbl label="Name"><Inp value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Lbl>
              <Lbl label="Type"><Sel value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} options={[["office", "Office / branch"], ["site", "Client or project site"]]} /></Lbl>
              <Lbl label="Address"><Inp value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Lbl>
              <Lbl label="Radius (50–1,000 m)"><Inp type="number" min={50} max={1000} value={f.radius} onChange={(e) => setF({ ...f, radius: e.target.value })} /></Lbl>
              <Lbl label="Latitude"><Inp value={f.lat} onChange={(e) => setF({ ...f, lat: e.target.value })} /></Lbl>
              <Lbl label="Longitude"><Inp value={f.lng} onChange={(e) => setF({ ...f, lng: e.target.value })} /></Lbl>
              <Lbl label="Attendance restriction"><Sel value={f.policy} onChange={(e) => setF({ ...f, policy: e.target.value })} options={[["inherit", "Use organization policy"], ...POLICIES]} /></Lbl>
            </div>
            <div className="flex flex-wrap gap-2"><Button onClick={saveOffice}>{f.id ? "Save location" : "Add location"}</Button><Button variant="outline" onClick={useMine}>Use my current location</Button>{f.id && <Button variant="ghost" onClick={() => setF(blank)}>Cancel edit</Button>}</div>
          </div> : <Notice>Only HR Admin can manage locations.</Notice>}
        </Panel>
        <Panel title={`Locations (${fences.length})`}>
          {!fences.length && <p className="text-sm text-muted-foreground">No locations yet.</p>}
          <ul className="divide-y text-sm">{fences.map((g) => <li key={g.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 py-2"><div className="min-w-0"><p className="font-medium">{g.name} <Tag>{g.active ? "Active" : "Inactive"}</Tag></p><p className="truncate text-xs text-muted-foreground">{g.kind === "site" ? "Project site" : "Office"} · {g.radius_m} m · {g.lat.toFixed(5)}, {g.lng.toFixed(5)}{g.address ? ` · ${g.address}` : ""}</p></div>
            {hr && <div className="flex shrink-0 gap-1"><Button size="sm" variant="outline" onClick={() => setF({ id: g.id, name: g.name, address: g.address ?? "", kind: g.kind, lat: String(g.lat), lng: String(g.lng), radius: String(g.radius_m), policy: g.attendance_policy })}>Edit</Button><Button size="sm" variant="ghost" onClick={() => void toggleOffice(g.id, !g.active)}>{g.active ? "Deactivate" : "Activate"}</Button></div>}</li>)}</ul>
        </Panel>
      </div>
      <Panel title="Employee location assignments">
        {hr && <div className="mb-3 grid gap-2 md:grid-cols-[1fr_1fr_auto_auto] md:items-end">
          <Lbl label="Employee"><Sel aria-label="Assign employee" value={as.employee} onChange={(e) => setAs({ ...as, employee: e.target.value })} options={[["", "Choose employee"], ...(a.data?.employees ?? []).map((e) => [e.id, `${e.name} (${e.id})`] as [string, string])]} /></Lbl>
          <Lbl label="Location"><Sel aria-label="Assign location" value={as.fence} onChange={(e) => setAs({ ...as, fence: e.target.value })} options={[["", "Choose location"], ...fences.filter((g) => g.active).map((g) => [g.id, g.name] as [string, string])]} /></Lbl>
          <div className="flex flex-wrap gap-1">{WEEKDAYS.map((d, i) => <label key={d} className="inline-flex items-center gap-1 text-xs"><input type="checkbox" checked={as.days.includes(i)} onChange={() => setAs({ ...as, days: as.days.includes(i) ? as.days.filter((x) => x !== i) : [...as.days, i].sort() })} />{d}</label>)}</div>
          <Button onClick={assign}>Assign</Button>
        </div>}
        <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="py-2">Employee</th><th>Location</th><th>Days</th><th>Status</th><th /></tr></thead>
          <tbody className="divide-y">{(a.data?.assignments ?? []).map((x) => <tr key={x.id}><td className="py-2">{emp(x.employee_id)}</td><td>{fences.find((g) => g.id === x.geofence_id)?.name ?? "—"}</td><td className="text-xs">{x.weekdays.map((d) => WEEKDAYS[d]).join(", ")}</td><td><Tag>{x.active ? "Active" : "Ended"}</Tag></td><td className="text-right">{hr && x.active && <Button size="sm" variant="ghost" onClick={() => void endAssignment(x.id)}>End</Button>}</td></tr>)}</tbody></table></div>
        {hr && !!a.data?.employees.length && <details className="mt-3 text-sm"><summary className="cursor-pointer text-xs font-medium">Hybrid schedules</summary><p className="my-2 text-xs text-muted-foreground">Scheduled employees are validated only on days their assignment includes; other days follow work-from-home rules.</p><ul className="divide-y">{a.data.employees.map((e) => <li key={e.id} className="flex items-center justify-between gap-2 py-1 text-xs"><span>{e.name}</span><Sel aria-label={`Location policy for ${e.name}`} value={e.attendance_location_mode} onChange={(ev) => void setMode(e.id, ev.target.value)} options={[["category", "Category policy"], ["scheduled", "Hybrid: assigned days"]]} /></li>)}</ul></details>}
      </Panel>
    </div>
  );
}

export function LocationReport() {
  const [date, setDate] = useState(todayISO()); const q = useAttendanceLocations(date); const s = useGpsSettings(); const a = useGeofenceAssignments();
  const lookup = useServerFn(saveAttendanceAddress); const summarize = useServerFn(summarizeLocationExceptions); const [aiBusy, setAiBusy] = useState(false); const refresh = useRefreshGeofences(); const [busy, setBusy] = useState("");
  const name = (id: string) => a.data?.employees.find((e) => e.id === id)?.name ?? id;
  const rows = q.data ?? [];
  const status = (r: (typeof rows)[number]) => r.inside_geofence == null ? "Not validated" : r.inside_geofence ? "Inside" : "Outside";
  const approval = (r: (typeof rows)[number]) => (r.regularization_requests as { status?: string } | null)?.status ?? (r.allowed ? "Accepted" : "Blocked");
  const exportXlsx = async () => {
    const XLSX = await import("xlsx");
    const data = [["Employee name", "Employee ID", "Punch", "Server time (IST)", "Latitude", "Longitude", "Accuracy (m)", "Address", "Assigned location", "Distance (m)", "Geo-fence status", "Exception reason", "AI summary", "Suspicious", "Approval status"], ...rows.map((r) => [name(r.employee_id), r.employee_id, r.punch_kind === "in" ? "Check-in" : "Check-out", new Date(r.recorded_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }), r.lat ?? "", r.lng ?? "", r.accuracy_m == null ? "" : Math.round(r.accuracy_m), r.location_address ?? "", r.office_name ?? "", r.distance_m == null ? "" : Math.round(r.distance_m), status(r), r.exception_reason ?? "", r.ai_summary ?? "", r.suspicious ? "Yes" : "No", approval(r)].map(spreadsheetCell))];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(data), "Attendance locations"); XLSX.writeFile(wb, `workvue-attendance-locations-${date}.xlsx`);
  };
  const pendingAi = rows.filter(needsAiSummary).length;
  const runAi = async () => { setAiBusy(true); try { const r = await summarize({ data: { date } }); if (r.error) toast.error(r.error); else { toast.success(`${r.updated} exception(s) summarized`); refresh(); } } finally { setAiBusy(false); } };
  const address = async (id: string) => { setBusy(id); try { const r = await lookup({ data: { eventId: id } }); if (r.error) toast.error(r.error); else refresh(); } finally { setBusy(""); } };
  const people = [...new Set(rows.filter((r) => r.lat != null).map((r) => r.employee_id))].map((id, i) => ({ id, name: name(id), color: `var(--chart-${(i % 5) + 1})`, route: rows.filter((r) => r.employee_id === id && r.lat != null && r.lng != null).reverse().map((r) => ({ lat: r.lat as number, lng: r.lng as number, at: r.recorded_at, accuracy: r.accuracy_m ?? 0, kind: r.punch_kind === "in" ? "check_in" : "check_out" })) }));
  return (
    <div className="space-y-3 pt-3">
      <div className="flex flex-wrap items-end gap-2"><Lbl label="Date"><Inp type="date" aria-label="Location report date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} /></Lbl><Button variant="outline" disabled={!rows.length} onClick={() => void exportXlsx()}>Export Excel</Button><Button variant="outline" disabled={!pendingAi || aiBusy} onClick={() => void runAi()}>{aiBusy ? "Summarizing…" : `Summarize new exceptions (AI)${pendingAi ? ` · ${pendingAi}` : ""}`}</Button><span className="ml-auto text-sm text-muted-foreground">{rows.length} location record(s)</span></div>
      {q.isError && <Notice>Location reports are unavailable for your role or subscription.</Notice>}
      <ClientOnly fallback={<div className="h-[420px] rounded-md border bg-muted" />}><Suspense fallback={<div className="h-[420px] rounded-md border bg-muted" />}><LocationMap people={people} fences={(s.data?.fences ?? []).filter((g) => g.active)} /></Suspense></ClientOnly>
      <Panel className="overflow-x-auto p-0 md:p-0"><table className="w-full min-w-[1250px] text-sm"><thead className="bg-muted/60 text-left text-xs text-muted-foreground"><tr>{["Employee", "Punch", "Server time (IST)", "GPS & accuracy", "Address", "Assigned location", "Distance", "Status", "Exception", "Approval"].map((h) => <th key={h} className="px-3 py-2.5 font-medium">{h}</th>)}</tr></thead>
        <tbody className="divide-y">{rows.map((r) => <tr key={r.id}><td className="px-3 py-2 font-medium">{name(r.employee_id)}<p className="text-xs font-normal text-muted-foreground">{r.employee_id}</p></td><td className="px-3">{r.punch_kind === "in" ? "Check-in" : "Check-out"}</td><td className="px-3">{new Date(r.recorded_at).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })}</td><td className="px-3 text-xs">{r.lat != null && r.lng != null ? `${r.lat.toFixed(5)}, ${r.lng.toFixed(5)} · ±${Math.round(r.accuracy_m ?? 0)} m` : "Not captured"}</td><td className="max-w-56 px-3 text-xs">{r.location_address ?? (r.lat != null ? <Button size="sm" variant="ghost" disabled={busy === r.id} onClick={() => void address(r.id)}>{busy === r.id ? "Looking up…" : "Look up address"}</Button> : "—")}</td><td className="px-3">{r.office_name ?? "—"}</td><td className="px-3">{r.distance_m == null ? "—" : `${Math.round(r.distance_m)} m`}</td><td className="px-3"><Tag>{status(r)}</Tag>{r.suspicious && <span className="ml-1"><Tag>Suspicious jump</Tag></span>}</td><td className="max-w-64 px-3 text-xs">{r.exception_reason ?? "None"}{r.ai_summary && <p className="mt-0.5 text-muted-foreground">AI: {r.ai_summary}</p>}</td><td className="px-3"><Tag>{approval(r)}</Tag></td></tr>)}</tbody></table>
        {!rows.length && !q.isLoading && <p className="p-4 text-sm text-muted-foreground">No authorized location records for this date.</p>}
      </Panel>
    </div>
  );
}
