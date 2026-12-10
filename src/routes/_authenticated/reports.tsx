import { createFileRoute } from "@tanstack/react-router";
import { ModuleGate } from "@/components/module-gate";
import { PageHeader, Panel } from "@/components/kit";
import { DEPARTMENTS, todayISO, useHR } from "@/lib/hr-store";
import { addDays, daysInclusive, isWeeklyOff } from "@/lib/hr-logic";
import { buildEvaluator, countsAsPresent, useAttendanceData } from "@/lib/attendance-db";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "HR Reports — WORKVUE" }, { name: "description", content: "Headcount, attendance and leave analytics." }, { property: "og:title", content: "HR Reports — WORKVUE" }, { property: "og:description", content: "HR analytics." }] }),
  component: () => <ModuleGate module="reports"><Reports /></ModuleGate>,
});

function Reports() {
  const st = useHR();
  const T = todayISO();
  const att = useAttendanceData();
  const ev = buildEvaluator(st, att.data, T);
  const days = Array.from({ length: 7 }, (_, i) => addDays(T, -i - 1)).filter((d) => !isWeeklyOff(d));
  const rows = DEPARTMENTS.map((d) => {
    const emps = st.employees.filter((e) => e.department === d);
    const act = emps.filter((e) => e.status === "Active");
    const marks = act.flatMap((e) => days.map((day) => ev(e.id, day).status));
    const rate = marks.length ? Math.round((marks.filter(countsAsPresent).length / marks.length) * 100) : 0;
    const leaveDays = st.leaves.filter((l) => l.status === "Approved" && emps.some((e) => e.id === l.empId)).reduce((s, l) => s + daysInclusive(l.from, l.to), 0);
    return { d, total: emps.length, active: act.length, rate, leaveDays };
  });
  return (
    <div className="space-y-5">
      <PageHeader title="HR Reports" desc="Derived live from shared demo records" />
      <Panel className="overflow-x-auto p-0 md:p-0">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="bg-muted/60 text-left text-xs text-muted-foreground"><tr>{["Department", "Headcount", "Active", "7-day attendance", "Approved leave days"].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y">{rows.map((r) => <tr key={r.d}><td className="px-4 py-2 font-medium">{r.d}</td><td className="px-4 py-2">{r.total}</td><td className="px-4 py-2">{r.active}</td><td className="px-4 py-2">{r.rate}%</td><td className="px-4 py-2">{r.leaveDays}</td></tr>)}</tbody>
        </table>
      </Panel>
    </div>
  );
}
