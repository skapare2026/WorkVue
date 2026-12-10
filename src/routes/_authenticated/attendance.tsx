import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Inp, Lbl, Notice, PageHeader, Panel, Sel, Tag } from "@/components/kit";
import { DEPARTMENTS, LOCATIONS, todayISO, useHR, type Employee } from "@/lib/hr-store";
import { cycleOf, dateRange, proposeLop, type DayEval } from "@/lib/hr-logic";
import { buildEvaluator, countsAsPresent, useAttendanceData, useRefreshAttendance } from "@/lib/attendance-db";
import { useMyRoles } from "@/hooks/use-my-roles";
import { supabase } from "@/integrations/supabase/client";
import { GpsTestButton, useGpsStatus, NativeDeviceStatus } from "@/components/gps-settings";
import { capturePosition } from "@/lib/gps";
import { GEO_ERROR_TEXT } from "@/lib/geo";
import { useRefreshGps } from "@/lib/gps-db";
import { GeofencingTab, LocationReport } from "@/components/geofencing";
import { useGpsSettings } from "@/lib/gps-db";
import { shouldCaptureLocation } from "@/lib/geofence-rules";
import { connectNativeGps, hasNativeGps, nativePlatform, stopNativeGps } from "@/lib/native-gps";

export const Route = createFileRoute("/_authenticated/attendance")({
  head: () => ({ meta: [{ title: "Attendance & LOP — WORKVUE" }, { name: "description", content: "Attendance register, grace counter, regularization, LOP approvals and exception report." }, { property: "og:title", content: "Attendance & LOP — WORKVUE" }, { property: "og:description", content: "Attendance, regularization and LOP approvals." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Attendance,
});

const companyId = async () => (await supabase.from("companies").select("id").maybeSingle()).data?.id;
async function audit(action: string, entity: string, entityId: string, detail: Record<string, string | number>) {
  const [{ data: u }, co] = await Promise.all([supabase.auth.getUser(), companyId()]);
  if (u.user && co) await supabase.from("audit_log").insert({ company_id: co, actor_id: u.user.id, action, entity, entity_id: entityId, detail });
}

function Attendance() {
  const st = useHR();
  const q = useAttendanceData();
  const me = useMyRoles();
  const T = todayISO();
  const ev = useMemo(() => buildEvaluator(st, q.data, T), [st, q.data, T]);
  const gps = useGpsStatus(); const cfg = useGpsSettings().data?.settings;
  return (
    <div className="space-y-5">
      <PageHeader title="Attendance & LOP" desc={q.data ? `Shift ${q.data.policy.start}–${q.data.policy.end} · ${q.data.policy.graceMinutes}-min grace, max ${q.data.policy.maxGrace} per month` : "Loading…"} />
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="flex items-center gap-1.5 rounded-full border px-3 py-1">Web check-in (server time) <Tag>Active</Tag></span>
        <span className="flex items-center gap-1.5 rounded-full border px-3 py-1">GPS tracking (browser) <Tag>{gps}</Tag></span>
        <span className="flex items-center gap-1.5 rounded-full border px-3 py-1">Geo-fencing <Tag>{!cfg ? "Unavailable" : cfg.geofence_enforced ? "Enforced" : "Disabled"}</Tag></span>
        <span className="flex items-center gap-1.5 rounded-full border px-3 py-1">Biometric devices <Tag>Disabled</Tag></span>
        <NativeDeviceStatus />
        <GpsTestButton />
      </div>
      {q.isError && <Notice>Could not load attendance records. Please refresh.</Notice>}
      <Tabs defaultValue="register">
        <TabsList className="flex h-auto flex-wrap">
          <TabsTrigger value="register">Register</TabsTrigger>
          <TabsTrigger value="regularization">Regularization</TabsTrigger>
          <TabsTrigger value="lop">LOP approvals</TabsTrigger>
          <TabsTrigger value="exceptions">Exception report</TabsTrigger>
          <TabsTrigger value="settings">Shift settings</TabsTrigger>
          <TabsTrigger value="geofencing">Geo-Fencing</TabsTrigger>
          <TabsTrigger value="locations">Location report</TabsTrigger>
        </TabsList>
        <TabsContent value="register"><Register ev={ev} me={me} /></TabsContent>
        <TabsContent value="regularization"><Regularization me={me} /></TabsContent>
        <TabsContent value="lop"><LopTab ev={ev} me={me} /></TabsContent>
        <TabsContent value="exceptions"><Exceptions ev={ev} /></TabsContent>
        <TabsContent value="settings"><Settings me={me} /></TabsContent>
        <TabsContent value="geofencing"><GeofencingTab /></TabsContent>
        <TabsContent value="locations"><LocationReport /></TabsContent>
      </Tabs>
    </div>
  );
}
type Me = ReturnType<typeof useMyRoles>;
type Ev = (empId: string, date: string) => DayEval;
const name = (emps: Employee[], id: string) => emps.find((e) => e.id === id)?.name ?? id;

function Register({ ev, me }: { ev: Ev; me: Me }) {
  const st = useHR(); const q = useAttendanceData(); const refresh = useRefreshAttendance(); const T = todayISO();
  const [date, setDate] = useState(T); const [dept, setDept] = useState("All"); const [loc, setLoc] = useState("All");
  const [fix, setFix] = useState<Employee | null>(null); const [reg, setReg] = useState<Employee | null>(null);
  const list = st.employees.filter((e) => e.status === "Active" && (dept === "All" || e.department === dept) && (loc === "All" || e.location === loc));
  const rows = list.map((e) => ({ e, d: ev(e.id, date) }));
  const graceLeft = (id: string) => { const used = dateRange(cycleOf(date) + "-01", date).filter((x) => ev(id, x).usedGrace).length; return Math.max(0, (q.data?.policy.maxGrace ?? 3) - used); };
  const refreshGps = useRefreshGps(); const gpsCfg = useGpsSettings().data?.settings;
  const punch = async (id: string, kind: "in" | "out") => {
    const native = id === me.employeeId && hasNativeGps();
    if (native && kind === "out") await stopNativeGps();
    if (native) {
      try { await connectNativeGps(kind === "in"); }
      catch (error) { toast.error(error instanceof Error ? error.message : "Device connection failed"); return; }
    }
    // Location is captured only for your own punch; the time is always the server's.
    let privacy = false;
    if (id === me.employeeId) { const p = await supabase.rpc("gps_privacy_permitted"); privacy = p.data === true; }
    const fix = shouldCaptureLocation(gpsCfg, id === me.employeeId, privacy) ? await capturePosition() : null;
    if (fix && fix.ok && gpsCfg && fix.accuracy > gpsCfg.accuracy_threshold_m) toast.warning(`GPS accuracy ±${Math.round(fix.accuracy)} m is weaker than the ${gpsCfg.accuracy_threshold_m} m limit.`);
    const loc = fix?.ok ? { _lat: fix.lat, _lng: fix.lng, _accuracy: fix.accuracy, _captured_at: fix.at } : {};
    const { data, error } = await supabase.rpc("attendance_punch_geo", { _employee_id: id, _kind: kind, _source: native ? nativePlatform() : "web", ...loc, ...(fix && !fix.ok ? { _error: fix.code } : {}) });
    if (error) { toast.error(error.message); return; }
    if (native) { try { await connectNativeGps(); } catch { toast.error("Attendance saved; native tracking could not start. Check device permissions."); } }
    const r = (data ?? {}) as { allowed?: boolean; reason?: string | null; distance_m?: number | null; suspicious?: boolean; location?: string; regularization_raised?: boolean; outside_geofence?: boolean; low_accuracy?: boolean; tracking?: boolean };
    if (r.allowed === false) { toast.error("Attendance not recorded", { description: `${r.reason ?? "Location validation failed"}. Submit a regularization request with your reason if this is incorrect.` }); refreshGps(); return; }
    toast.success(kind === "in" ? "Checked in" : "Checked out", { description: [
      r.location === "captured" ? `Location saved${r.low_accuracy ? " (low accuracy)" : ""}` : fix && !fix.ok ? GEO_ERROR_TEXT[fix.code] : null,
      r.regularization_raised ? "A regularization request was sent to HR." : null,
      r.reason ? `${r.reason}${r.distance_m != null ? ` (${Math.round(r.distance_m)} m from assigned location)` : ""}.` : null,
      r.suspicious ? "Unusual location change flagged for HR review." : null,
      r.tracking ? (native ? "Native service requested. Its GPS status will update after the first verified location." : "Browser tracking only while the page is open.") : null,
    ].filter(Boolean).join(" ") || undefined });
    await refresh(); refreshGps();
  };
  const canPunch = (id: string) => !!q.data && !q.isFetching && date === T && (me.isStaff || me.employeeId === id);
  const counts = ["Present", "Late", "Absent", "Leave", "Not checked in"].map((s) => [s, rows.filter((r) => r.d.status === s).length] as const);
  return (
    <div className="space-y-4 pt-3">
      {!me.isStaff && !me.employeeId && <Notice>Your account is not linked to an employee record, so you can view the register but not check in.</Notice>}
      <div className="grid gap-2 sm:grid-cols-3">
        <Inp type="date" aria-label="Date" value={date} min={q.data?.from} max={T} onChange={(e) => setDate(e.target.value)} />
        <Sel aria-label="Department" value={dept} onChange={(e) => setDept(e.target.value)} options={["All", ...DEPARTMENTS]} />
        <Sel aria-label="Location" value={loc} onChange={(e) => setLoc(e.target.value)} options={["All", ...LOCATIONS]} />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">{counts.map(([s, n]) => <Panel key={s}><p className="text-xs text-muted-foreground">{s}</p><p className="font-display text-2xl font-bold">{n}</p></Panel>)}</div>
      <Panel className="overflow-x-auto p-0 md:p-0">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="bg-muted/60 text-left text-xs text-muted-foreground"><tr>{["Employee", "Department", "In", "Out", "Status", "Grace left", "Notes", ""].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y">{rows.map(({ e, d }) => (
            <tr key={e.id}>
              <td className="px-4 py-2"><Link to="/employees/$id" params={{ id: e.id }} className="font-medium hover:text-accent">{e.name}</Link></td>
              <td className="px-4 py-2">{e.department}</td>
              <td className="px-4 py-2">{d.record?.checkIn ?? "—"}</td>
              <td className="px-4 py-2">{d.record?.checkOut ?? "—"}{d.autoClosed && <span className="ml-1 text-xs text-muted-foreground">(auto)</span>}</td>
              <td className="px-4 py-2"><Tag>{d.status}</Tag></td>
              <td className="px-4 py-2">{graceLeft(e.id)}</td>
              <td className="px-4 py-2 text-xs text-muted-foreground">{d.record?.correctionReason ? `Corrected: “${d.record.correctionReason}”` : d.usedGrace ? `Grace used (${d.lateMinutes} min)` : d.needsRegularization ? `Late ${d.lateMinutes} min — needs regularization` : d.autoClosed ? "Missing check-out, auto-closed" : ""}</td>
              <td className="space-x-1 whitespace-nowrap px-4 py-2 text-right">
                {canPunch(e.id) && !d.record?.checkIn && <Button size="sm" onClick={() => punch(e.id, "in")}>Check in</Button>}
                {canPunch(e.id) && d.record?.checkIn && !d.record.checkOut && <Button size="sm" variant="secondary" onClick={() => punch(e.id, "out")}>Check out</Button>}
                {(me.isStaff || me.employeeId === e.id) && (d.status === "Late" || d.status === "Absent" || d.autoClosed) && <Button size="sm" variant="outline" onClick={() => setReg(e)}>Regularize</Button>}
                {me.isHR && <Button size="sm" variant="ghost" onClick={() => setFix(e)}>Correct</Button>}
              </td>
            </tr>))}</tbody>
        </table>
      </Panel>
      {fix && <Correct emp={fix} date={date} onClose={() => setFix(null)} />}
      {reg && <RaiseReg emp={reg} date={date} onClose={() => setReg(null)} />}
    </div>
  );
}

function Correct({ emp, date, onClose }: { emp: Employee; date: string; onClose: () => void }) {
  const refresh = useRefreshAttendance();
  const [s, setS] = useState("Present"); const [reason, setReason] = useState("");
  const save = async () => {
    if (reason.trim().length < 5) { toast.error("Please enter a reason (min 5 characters)."); return; }
    const co = await companyId(); if (!co) { toast.error("No company found for your account."); return; }
    const { error } = await supabase.from("attendance_records").upsert({ company_id: co, employee_id: emp.id, work_date: date, corrected_status: s, correction_reason: reason.trim() }, { onConflict: "employee_id,work_date" });
    if (error) { toast.error(error.message); return; }
    await audit("attendance.correct", "attendance", `${emp.id}|${date}`, { status: s, reason: reason.trim() });
    toast.success("Attendance corrected"); refresh(); onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Correct attendance — {emp.name}, {date}</DialogTitle></DialogHeader>
        <Lbl label="Status"><Sel value={s} onChange={(e) => setS(e.target.value)} options={["Present", "Half Day", "Absent", "Leave"]} /></Lbl>
        <Lbl label="Reason (required, recorded)"><Inp value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Verified site visit with manager" /></Lbl>
        <Notice>HR corrections are saved to the audit log with your name and time.</Notice>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save}>Save correction</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RaiseReg({ emp, date, onClose }: { emp: Employee; date: string; onClose: () => void }) {
  const refresh = useRefreshAttendance(); const [reason, setReason] = useState("");
  const save = async () => {
    if (reason.trim().length < 5) { toast.error("Please enter a reason (min 5 characters)."); return; }
    const co = await companyId(); if (!co) { toast.error("No company found for your account."); return; }
    const { error } = await supabase.from("regularization_requests").insert({ company_id: co, employee_id: emp.id, work_date: date, reason: reason.trim() });
    if (error) { toast.error(error.message); return; }
    toast.success("Regularization sent to HR"); refresh(); onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Request regularization — {emp.name}, {date}</DialogTitle></DialogHeader>
        <Lbl label="Reason"><Inp value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Client site visit before office" /></Lbl>
        <Notice>HR reviews the request. While it is pending, no loss-of-pay is proposed for this day.</Notice>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save}>Submit</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Regularization({ me }: { me: Me }) {
  const st = useHR(); const q = useAttendanceData(); const refresh = useRefreshAttendance();
  const review = async (id: string, status: "Approved" | "Rejected") => {
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("regularization_requests").update({ status, reviewed_by: u.user?.id ?? null, reviewed_at: new Date().toISOString() }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    await audit(`regularization.${status.toLowerCase()}`, "regularization", id, { status });
    toast.success(`Request ${status.toLowerCase()}`); refresh();
  };
  const regs = q.data?.regs ?? [];
  return (
    <Panel className="mt-3 overflow-x-auto p-0 md:p-0">
      {!regs.length && <p className="p-4 text-sm text-muted-foreground">No regularization requests yet. Raise one from the Register for a Late, Absent or auto-closed day.</p>}
      {!!regs.length && <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-muted/60 text-left text-xs text-muted-foreground"><tr>{["Employee", "Date", "Reason", "Status", ""].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr></thead>
        <tbody className="divide-y">{regs.map((r) => (
          <tr key={r.id}><td className="px-4 py-2 font-medium">{name(st.employees, r.employee_id)}</td><td className="px-4 py-2">{r.work_date}</td><td className="px-4 py-2">{r.reason}</td><td className="px-4 py-2"><Tag>{r.status}</Tag></td>
            <td className="space-x-1 px-4 py-2 text-right">{me.isHR && r.status === "Pending" && <><Button size="sm" onClick={() => review(r.id, "Approved")}>Approve</Button><Button size="sm" variant="outline" onClick={() => review(r.id, "Rejected")}>Reject</Button></>}</td></tr>))}</tbody>
      </table>}
    </Panel>
  );
}

function LopTab({ ev, me }: { ev: Ev; me: Me }) {
  const st = useHR(); const q = useAttendanceData(); const refresh = useRefreshAttendance(); const T = todayISO();
  const [month, setMonth] = useState(cycleOf(T));
  const lops = (q.data?.lops ?? []).filter((l) => cycleOf(l.work_date) === month);
  const generate = async () => {
    const co = await companyId(); if (!co || !q.data) return;
    const start = month + "-01"; const end = [T, month + "-31"].sort()[0] ?? T;
    const dates = dateRange(start, end).filter((d) => d < T && d >= q.data!.from);
    const existing = new Set(q.data.lops.map((l) => `${l.employee_id}|${l.work_date}`));
    const rows = st.employees.filter((e) => e.status === "Active").flatMap((e) => {
      const pending = new Set(q.data!.regs.filter((r) => r.employee_id === e.id && r.status === "Pending").map((r) => r.work_date));
      const days = new Map(dates.map((d) => [d, ev(e.id, d)]));
      return proposeLop(days, pending).filter((p) => !existing.has(`${e.id}|${p.date}`)).map((p) => ({ company_id: co, employee_id: e.id, work_date: p.date, days: p.days, reason: p.reason }));
    });
    if (!rows.length) { toast.info("No new loss-of-pay days to propose for this month."); return; }
    const { error } = await supabase.from("lop_proposals").insert(rows);
    if (error) { toast.error(error.message); return; }
    await audit("lop.propose", "lop", month, { count: rows.length });
    toast.success(`${rows.length} LOP day(s) proposed for HR review`); refresh();
  };
  const review = async (ids: string[], status: "Approved" | "Rejected") => {
    if (!ids.length) return;
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("lop_proposals").update({ status, reviewed_by: u.user?.id ?? null, reviewed_at: new Date().toISOString() }).in("id", ids);
    if (error) { toast.error(error.message); return; }
    await audit(`lop.${status.toLowerCase()}`, "lop", ids.join(","), { count: ids.length });
    toast.success(`${ids.length} LOP record(s) ${status.toLowerCase()}`); refresh();
  };
  const pendingIds = lops.filter((l) => l.status === "Proposed").map((l) => l.id);
  const approvedDays = lops.filter((l) => l.status === "Approved").reduce((s, l) => s + l.days, 0);
  return (
    <div className="space-y-3 pt-3">
      <Notice>Loss-of-pay is only proposed by the system. Only HR-approved LOP may be used for payroll (payroll remains illustrative).</Notice>
      <div className="flex flex-wrap items-end gap-2">
        <Lbl label="Month"><Inp type="month" value={month} max={cycleOf(T)} onChange={(e) => setMonth(e.target.value)} /></Lbl>
        {me.isHR && <><Button onClick={generate}>Generate proposals</Button><Button variant="secondary" disabled={!pendingIds.length} onClick={() => review(pendingIds, "Approved")}>Approve all proposed ({pendingIds.length})</Button></>}
        <span className="ml-auto text-sm">Approved LOP this month: <b>{approvedDays}</b> day(s)</span>
      </div>
      <Panel className="overflow-x-auto p-0 md:p-0">
        {!lops.length && <p className="p-4 text-sm text-muted-foreground">No LOP records for this month.{me.isHR ? " Use Generate proposals." : ""}</p>}
        {!!lops.length && <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-muted/60 text-left text-xs text-muted-foreground"><tr>{["Employee", "Date", "Days", "Reason", "Status", ""].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y">{lops.map((l) => (
            <tr key={l.id}><td className="px-4 py-2 font-medium">{name(st.employees, l.employee_id)}</td><td className="px-4 py-2">{l.work_date}</td><td className="px-4 py-2">{l.days}</td><td className="px-4 py-2 text-xs">{l.reason}</td><td className="px-4 py-2"><Tag>{l.status === "Proposed" ? "Pending" : l.status}</Tag></td>
              <td className="space-x-1 px-4 py-2 text-right">{me.isHR && l.status === "Proposed" && <><Button size="sm" onClick={() => review([l.id], "Approved")}>Approve</Button><Button size="sm" variant="outline" onClick={() => review([l.id], "Rejected")}>Reject</Button></>}</td></tr>))}</tbody>
        </table>}
      </Panel>
    </div>
  );
}

function Exceptions({ ev }: { ev: Ev }) {
  const st = useHR(); const q = useAttendanceData(); const T = todayISO();
  const [month, setMonth] = useState(cycleOf(T));
  const dates = dateRange(month + "-01", [T, month + "-31"].sort()[0] ?? T).filter((d) => d < T && d >= (q.data?.from ?? ""));
  const rows = st.employees.filter((e) => e.status === "Active").map((e) => {
    const ds = dates.map((d) => ev(e.id, d));
    return { e, late: ds.filter((d) => d.status === "Late").length, grace: ds.filter((d) => d.usedGrace).length, absent: ds.filter((d) => d.status === "Absent").length, auto: ds.filter((d) => d.autoClosed).length, present: ds.filter((d) => countsAsPresent(d.status)).length };
  }).filter((r) => r.late || r.absent || r.auto || r.grace >= (q.data?.policy.maxGrace ?? 3));
  const csv = () => {
    const lines = [["Employee ID", "Name", "Department", "Late (needs regularization)", "Grace used", "Absent", "Auto-closed"], ...rows.map((r) => [r.e.id, r.e.name, r.e.department, r.late, r.grace, r.absent, r.auto])].map((l) => l.map(csvCell).join(",")).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([lines], { type: "text/csv" })); a.download = `attendance-exceptions-${month}.csv`; a.click();
  };
  return (
    <div className="space-y-3 pt-3">
      <div className="flex flex-wrap items-end gap-2"><Lbl label="Month"><Inp type="month" value={month} max={cycleOf(T)} onChange={(e) => setMonth(e.target.value)} /></Lbl><Button variant="outline" onClick={csv} disabled={!rows.length}>Download CSV</Button><span className="ml-auto text-sm text-muted-foreground">{rows.length} employee(s) with exceptions</span></div>
      <Panel className="overflow-x-auto p-0 md:p-0">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-muted/60 text-left text-xs text-muted-foreground"><tr>{["Employee", "Department", "Late", "Grace used", "Absent", "Auto-closed"].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y">{rows.map((r) => <tr key={r.e.id}><td className="px-4 py-2 font-medium">{r.e.name}</td><td className="px-4 py-2">{r.e.department}</td><td className="px-4 py-2">{r.late}</td><td className="px-4 py-2">{r.grace}</td><td className="px-4 py-2">{r.absent}</td><td className="px-4 py-2">{r.auto}</td></tr>)}</tbody>
        </table>
      </Panel>
    </div>
  );
}

function Settings({ me }: { me: Me }) {
  const q = useAttendanceData(); const refresh = useRefreshAttendance(); const p = q.data?.policy;
  const [f, setF] = useState<{ start: string; end: string; grace: string; max: string } | null>(null);
  const v = f ?? (p ? { start: p.start, end: p.end, grace: String(p.graceMinutes), max: String(p.maxGrace) } : null);
  if (!v) return null;
  const save = async () => {
    const grace = Number(v.grace), max = Number(v.max);
    if (v.end <= v.start) { toast.error("Shift end must be after start."); return; }
    if (!(grace >= 0 && grace <= 60 && max >= 0 && max <= 10)) { toast.error("Grace must be 0–60 minutes and uses 0–10."); return; }
    const co = await companyId(); if (!co) return;
    const { error } = await supabase.from("shift_policies").update({ start_time: v.start, end_time: v.end, grace_minutes: grace, max_grace_per_cycle: max, updated_at: new Date().toISOString() }).eq("company_id", co);
    if (error) { toast.error(error.message); return; }
    await audit("shift_policy.update", "shift_policy", co, { start: v.start, end: v.end, grace, max });
    toast.success("Shift settings saved"); setF(null); refresh();
  };
  return (
    <Panel className="mt-3 max-w-xl space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Lbl label="Shift start"><Inp type="time" disabled={!me.isHR} value={v.start} onChange={(e) => setF({ ...v, start: e.target.value })} /></Lbl>
        <Lbl label="Shift end (auto check-out time)"><Inp type="time" disabled={!me.isHR} value={v.end} onChange={(e) => setF({ ...v, end: e.target.value })} /></Lbl>
        <Lbl label="Grace minutes"><Inp type="number" disabled={!me.isHR} value={v.grace} onChange={(e) => setF({ ...v, grace: e.target.value })} /></Lbl>
        <Lbl label="Grace uses per month"><Inp type="number" disabled={!me.isHR} value={v.max} onChange={(e) => setF({ ...v, max: e.target.value })} /></Lbl>
      </div>
      <p className="text-xs text-muted-foreground">Open check-ins from earlier days are closed automatically at the shift end time and flagged in the exception report. The attendance cycle is the calendar month; Sunday is the weekly off.</p>
      {me.isHR ? <Button onClick={save}>Save settings</Button> : <Notice>Only HR Admin can change shift settings.</Notice>}
    </Panel>
  );
}

function csvCell(v: unknown) { if (typeof v === "number") return String(v); let t = String(v ?? ""); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }
