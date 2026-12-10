import { createFileRoute } from "@tanstack/react-router";
import { ModuleGate } from "@/components/module-gate";
import { useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Inp, Lbl, Notice, PageHeader, Panel, Sel } from "@/components/kit";
import { DEPARTMENTS, hr, todayISO, useHR } from "@/lib/hr-store";
import { addDays, onLeave, shiftConflicts, SHIFTS, type ShiftName } from "@/lib/hr-logic";

export const Route = createFileRoute("/_authenticated/shifts")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Shift Management — WORKVUE" }, { name: "description", content: "Shift calendar, assignment and conflict warnings." }, { property: "og:title", content: "Shift Management — WORKVUE" }, { property: "og:description", content: "Shift calendar and assignment." }] }),
  component: () => <ModuleGate module="attendance"><Shifts /></ModuleGate>,
});
const NAMES = Object.keys(SHIFTS) as ShiftName[];
const short: Record<ShiftName, string> = { General: "GEN", Morning: "MOR", Evening: "EVE", "Field Service": "FLD" };

function Shifts() {
  const st = useHR();
  const T = todayISO();
  const days = Array.from({ length: 7 }, (_, i) => addDays(T, i));
  const [dept, setDept] = useState("All");
  const active = st.employees.filter((e) => e.status === "Active");
  const [f, setF] = useState({ empId: active[0]?.id ?? "", date: T, shift: "General" as ShiftName });
  const [warn, setWarn] = useState<string | null>(null);
  const conflicts = shiftConflicts(st.shifts, f);
  const assign = (replace: boolean) => {
    if (!replace && conflicts.length && !warn) { setWarn(`Overlaps ${conflicts.map((c) => c.shift).join(", ")} shift already rostered on ${f.date}.`); return; }
    hr.assignShift(f.empId, f.date, f.shift, replace); setWarn(null); toast.success(replace ? "Shift replaced" : "Shift assigned");
  };
  const list = active.filter((e) => dept === "All" || e.department === dept);
  return (
    <div className="space-y-5">
      <PageHeader title="Shift Management" desc="Weekly roster" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{NAMES.map((n) => <Panel key={n}><p className="text-sm font-medium">{n} <span className="text-xs text-muted-foreground">({short[n]})</span></p><p className="text-xs text-muted-foreground">{String(SHIFTS[n].start).padStart(2, "0")}:00 – {SHIFTS[n].end}:00</p></Panel>)}</div>
      <Panel title="Assign shift">
        <div className="grid gap-3 sm:grid-cols-4">
          <Lbl label="Employee"><Sel value={f.empId} onChange={(e) => { setF({ ...f, empId: e.target.value }); setWarn(null); }} options={active.map((e) => [e.id, e.name] as [string, string])} /></Lbl>
          <Lbl label="Date"><Inp type="date" value={f.date} onChange={(e) => { setF({ ...f, date: e.target.value }); setWarn(null); }} /></Lbl>
          <Lbl label="Shift"><Sel value={f.shift} onChange={(e) => { setF({ ...f, shift: e.target.value as ShiftName }); setWarn(null); }} options={NAMES} /></Lbl>
          <div className="flex items-end"><Button className="w-full" onClick={() => assign(false)}>Assign</Button></div>
        </div>
        {onLeave(st.leaves, f.empId, f.date) && <div className="mt-3"><Notice>Note: this employee is on approved leave on {f.date}.</Notice></div>}
        {warn && <div className="mt-3 space-y-2"><Notice>⚠ Conflict: {warn}</Notice><div className="flex gap-2"><Button size="sm" onClick={() => assign(true)}>Replace existing shift</Button><Button size="sm" variant="outline" onClick={() => { hr.assignShift(f.empId, f.date, f.shift, false); setWarn(null); toast.warning("Assigned with overlap"); }}>Keep both</Button><Button size="sm" variant="ghost" onClick={() => setWarn(null)}>Cancel</Button></div></div>}
      </Panel>
      <Panel title="Shift calendar" action={<Sel aria-label="Department" value={dept} onChange={(e) => setDept(e.target.value)} options={["All", ...DEPARTMENTS]} className="w-48" />} className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-xs">
          <thead><tr><th className="text-left font-medium text-muted-foreground">Employee</th>{days.map((d) => <th key={d} className="font-medium text-muted-foreground">{d.slice(5)}</th>)}</tr></thead>
          <tbody>{list.map((e) => (
            <tr key={e.id} className="border-t"><td className="py-1.5 pr-2">{e.name}</td>
              {days.map((d) => { const ss = st.shifts.filter((s) => s.empId === e.id && s.date === d); const lv = onLeave(st.leaves, e.id, d);
                const clash = ss.some((s, i) => ss.some((o, j) => j > i && SHIFTS[o.shift].start < SHIFTS[s.shift].end && SHIFTS[s.shift].start < SHIFTS[o.shift].end));
                return <td key={d} className="px-1 py-1 text-center"><div className={`flex flex-wrap justify-center gap-0.5 rounded p-0.5 ${clash ? "ring-2 ring-destructive" : ""}`}>
                  {lv && <span className="rounded bg-accent/15 px-1 text-accent">LV</span>}
                  {ss.map((s) => <span key={s.id} className="group inline-flex items-center rounded bg-secondary px-1">{short[s.shift]}<button aria-label="Remove shift" onClick={() => hr.removeShift(s.id)} className="hidden group-hover:inline"><X className="size-3" /></button></span>)}
                </div></td>; })}
            </tr>))}</tbody>
        </table>
      </Panel>
    </div>
  );
}
