import { createFileRoute, Navigate } from "@tanstack/react-router";
import { Users, UserCheck, UserX, CalendarOff, ClipboardCheck, HardHat, AlertTriangle, Info, ShieldAlert } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { addDays } from "@/lib/hr-logic";
import { buildEvaluator, countsAsPresent, useAttendanceData } from "@/lib/attendance-db";
import { DEPARTMENTS, dashboardStats, expiringCerts, progressOf, todayISO, useHR } from "@/lib/hr-store";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis, ResponsiveContainer, Tooltip } from "recharts";
import { useDemoSession } from "@/lib/demo-view";
import { useCompany } from "@/hooks/use-workspace";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
      { title: "Organization Dashboard — WORKVUE" },
      { name: "description", content: "Role-based organization dashboard for HR operations and workforce management." },
      { property: "og:title", content: "Organization Dashboard — WORKVUE" },
      { property: "og:description", content: "Organization-specific HR and workforce overview." },
    ],
  }),
  component: Dashboard,
});


const colors = ["var(--warning)", "var(--destructive)", "var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--muted-foreground)"];

function Dashboard() {
  const demo = useDemoSession();
  const company = useCompany().data;
  const organizationName = company?.name ?? "Your Organization";
  const st = useHR();
  const T = todayISO();
  const att = useAttendanceData();
  const ev = buildEvaluator(st, att.data, T);
  const activeEmps = st.employees.filter((e) => e.status === "Active");
  const todayS = activeEmps.map((e) => ev(e.id, T).status);
  const d = { ...dashboardStats(st, T), present: todayS.filter(countsAsPresent).length, absent: todayS.filter((s) => s === "Absent" || s === "Not checked in").length, leave: todayS.filter((s) => s === "Leave").length };
  const stats = [
    { label: "Total employees", value: d.total, icon: Users, note: `${d.active} active`, to: "/employees" },
    { label: "Present today", value: d.present, icon: UserCheck, note: `${d.active ? Math.round((d.present / d.active) * 100) : 0}% of active staff`, to: "/attendance" },
    { label: "Absent", value: d.absent, icon: UserX, note: "Absent or not yet checked in", to: "/attendance" },
    { label: "On leave", value: d.leave, icon: CalendarOff, note: "Approved leave today", to: "/leave" },
    { label: "Pending approvals", value: d.pending, icon: ClipboardCheck, note: "Leave requests", to: "/leave" },
    { label: "Field engineers available", value: d.fieldAvailable, icon: HardHat, note: `of ${d.fieldTotal} active field staff`, to: "/field" },
  ];
  const departments = DEPARTMENTS.map((name) => ({ name, value: st.employees.filter((e) => e.department === name && e.status === "Active").length }));
  const attendance = Array.from({ length: 7 }, (_, i) => addDays(T, i - 6)).map((day) => {
    const s = activeEmps.map((e) => ev(e.id, day).status);
    return { day: day.slice(5), present: s.filter(countsAsPresent).length, absent: s.filter((x) => x === "Absent").length, leave: s.filter((x) => x === "Leave").length };
  });
  const certs = expiringCerts(st, 30);
  const obOpen = Object.values(st.onboarding).filter((o) => progressOf(o) < 100).length;
  if (demo.data) return <Navigate to="/demo-workspace/$section" params={{ section: "dashboard" }} replace />;
  const alerts = [
    ...(certs.length ? [{ icon: ShieldAlert, tone: "text-destructive", title: `${certs.length} certification(s) expired or expiring within 30 days`, meta: "Skills & Certifications" }] : []),
    ...(d.pending ? [{ icon: AlertTriangle, tone: "text-warning", title: `${d.pending} leave request(s) awaiting approval`, meta: "Leave Management" }] : []),
    ...(obOpen ? [{ icon: Info, tone: "text-accent", title: `${obOpen} new joiner(s) with incomplete onboarding`, meta: "Employee Onboarding" }] : []),
    ...(d.fieldAvailable < 3 ? [{ icon: AlertTriangle, tone: "text-warning", title: `Only ${d.fieldAvailable} field engineer(s) free today`, meta: "Field Workforce" }] : []),
  ];
  return (
    <div className="space-y-6">
      <section className="bg-hero rounded-2xl p-6 text-primary-foreground shadow-card md:p-8">
        <p className="text-sm opacity-80">{organizationName} · Executive overview</p>
        <h1 className="font-display mt-1 text-2xl font-bold md:text-3xl">{organizationName} HR overview</h1>
        <p className="mt-2 max-w-xl text-sm opacity-85">Here is today's workforce snapshot across your organization's teams and locations.</p>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map((s) => (
          <Link key={s.label} to={s.to} className="rounded-xl border bg-card p-5 shadow-card transition hover:border-accent">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{s.label}</p>
                <p className="font-display mt-1 text-3xl font-bold">{s.value}</p>
              </div>
              <div className="flex size-10 items-center justify-center rounded-lg bg-accent/10 text-accent">
                <s.icon className="size-5" />
              </div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{s.note}</p>
          </Link>
        ))}
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="rounded-xl border bg-card p-5 shadow-card lg:col-span-3">
          <h2 className="font-display font-semibold">Attendance — last 7 days</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={attendance}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="day" stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: "var(--muted)" }} />
                <Bar dataKey="present" name="Present" fill="var(--chart-1)" radius={[6, 6, 0, 0]} />
                <Bar dataKey="absent" name="Absent" fill="var(--chart-2)" radius={[6, 6, 0, 0]} />
                <Bar dataKey="leave" name="Leave" fill="var(--chart-3)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rounded-xl border bg-card p-5 shadow-card lg:col-span-2">
          <h2 className="font-display font-semibold">Department distribution</h2>
          <div className="mt-2 h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={departments} dataKey="value" innerRadius={45} outerRadius={75} paddingAngle={2}>
                  {departments.map((d, i) => <Cell key={d.name} fill={colors[i]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-3 grid grid-cols-2 gap-2 text-xs">
            {departments.map((d, i) => (
              <li key={d.name} className="flex items-center gap-2">
                <span className="size-2.5 rounded-full" style={{ background: colors[i] }} />
                <span className="text-muted-foreground">{d.name}</span>
                <span className="ml-auto font-medium">{d.value}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="rounded-xl border bg-card p-5 shadow-card">
        <h2 className="font-display font-semibold">HR alerts</h2>
        <ul className="mt-3 divide-y">
          {!alerts.length && <li className="py-3 text-sm text-muted-foreground">No alerts.</li>}
          {alerts.map((a) => (
            <li key={a.title} className="flex items-start gap-3 py-3">
              <a.icon className={`mt-0.5 size-5 shrink-0 ${a.tone}`} />
              <div>
                <p className="text-sm font-medium">{a.title}</p>
                <p className="text-xs text-muted-foreground">{a.meta}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
