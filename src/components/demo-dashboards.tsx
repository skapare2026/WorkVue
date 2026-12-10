import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { AlertTriangle, ArrowRight, BookOpen, CalendarCheck, CalendarOff, Cake, CheckCircle2, Clock3, Download, FileText, FlaskConical, Gift, MapPin, MessageSquare, Receipt, UserCheck, Users, UserX, Wallet } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Notice, PageHeader, Panel, Tag } from "@/components/kit";
import { cashBalance, currentMonth, downloadPayslip, INR, today, useDemoAction, workingDays, type DemoData, type DemoEmployee } from "@/lib/demo-view";

const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--muted-foreground)"];
const shortDate = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

export function DemoDashboard({ data }: { data: DemoData }) {
  return data.session.role === "hr_admin" ? <HrDashboard data={data} /> : <EmployeeDashboard data={data} />;
}

function Metric({ label, value, note, icon: Icon }: { label: string; value: string | number; note: string; icon: typeof Users }) {
  return <div className="rounded-xl border bg-card p-4 shadow-card"><div className="flex items-start justify-between gap-3"><div><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-display text-2xl font-extrabold">{value}</p></div><div className="rounded-lg bg-accent/10 p-2 text-accent"><Icon className="size-4" /></div></div><p className="mt-2 text-[11px] text-muted-foreground">{note}</p></div>;
}

function DemoLink({ section, children }: { section: string; children: ReactNode }) {
  return <Link to="/demo-workspace/$section" params={{ section }} className="flex items-center justify-between rounded-lg border bg-card p-3 text-sm font-medium transition hover:border-accent">{children}<ArrowRight className="size-4 text-accent" /></Link>;
}

function HrDashboard({ data }: { data: DemoData }) {
  const T = today(); const month = currentMonth(); const action = useDemoAction();
  const employees = data.employees; const active = employees.filter((e) => e.status === "Active");
  const attendance = data.attendance.filter((a) => a.work_date === T);
  const pending = data.leaves.filter((l) => l.status === "Pending").length + data.regularizations.filter((r) => r.status === "Pending").length + data.advances.filter((a) => a.status === "Pending").length;
  const monthPayroll = data.payroll.filter((p) => p.month === month);
  const payrollRows = monthPayroll.length ? monthPayroll : data.payroll.filter((p) => p.month === data.payroll[0]?.month);
  const advances = data.cashbook.filter((c) => c.month === month && ["advance", "top_up"].includes(c.kind)).reduce((n, c) => n + Number(c.amount), 0);
  const trend = Array.from({ length: 7 }, (_, i) => { const d = new Date(`${T}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - 6 + i); const date = d.toISOString().slice(0, 10); const rows = data.attendance.filter((a) => a.work_date === date); return { day: shortDate(date), Present: rows.filter((a) => ["Present", "Late", "Half Day"].includes(a.status)).length, Absent: rows.filter((a) => a.status === "Absent").length, Leave: rows.filter((a) => a.status === "Leave").length }; });
  const departments = [...new Set(employees.map((e) => e.department))].map((name) => ({ name, value: active.filter((e) => e.department === name).length }));
  const process = async () => { try { await action.mutateAsync({ action: "process_payroll" }); toast.success("Fictional payroll run prepared"); } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); } };
  return <div className="space-y-6">
    <PageHeader title="HR command centre" desc={`${data.session.workspace_name} · ${T} · all figures derive from this private demo`}><Button variant="outline" onClick={process} disabled={action.isPending}><Wallet /> Process Sample Payroll</Button></PageHeader>
    <Notice><b>Demo Mode — Sample Data.</b> All 35 employee profiles and every transaction are fictional. Payroll is illustrative; no payments, emails or SMS are processed.</Notice>
    <section className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-5">
      <Metric label="Total employees" value={employees.length} note={`${active.length} active`} icon={Users} />
      <Metric label="Present today" value={attendance.filter((a) => ["Present", "Late", "Half Day"].includes(a.status)).length} note="Includes sample late arrivals" icon={UserCheck} />
      <Metric label="Absent" value={attendance.filter((a) => a.status === "Absent").length} note="Fictional daily register" icon={UserX} />
      <Metric label="On leave" value={attendance.filter((a) => a.status === "Leave").length} note="Approved sample leave" icon={CalendarOff} />
      <Metric label="Late arrivals" value={attendance.filter((a) => a.status === "Late").length} note="Shift and grace examples" icon={Clock3} />
      <Metric label="Pending approvals" value={pending} note="Leave, attendance and advances" icon={AlertTriangle} />
      <Metric label="Pending claims" value={data.claims.filter((c) => ["Submitted", "Verified", "Approved"].includes(c.status)).length} note="Verification to settlement" icon={Receipt} />
      <Metric label="Active field employees" value={new Set(data.routes.map((r) => r.employee_id)).size} note="Simulated GPS routes only" icon={MapPin} />
      <Metric label="Sample payroll" value={INR(payrollRows.reduce((n, p) => n + Number(p.net), 0))} note={`${payrollRows[0]?.month ?? month} net · illustrative`} icon={Wallet} />
      <Metric label="Cash advances" value={INR(advances)} note="Fictional monthly ledger" icon={BookOpen} />
    </section>
    <section className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
      <Panel title="Attendance trends — last 7 days"><div className="h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={trend}><CartesianGrid stroke="var(--border)" vertical={false} strokeDasharray="3 3" /><XAxis dataKey="day" fontSize={11} tickLine={false} /><YAxis fontSize={11} tickLine={false} /><Tooltip /><Bar dataKey="Present" stackId="a" fill="var(--chart-2)" /><Bar dataKey="Absent" stackId="a" fill="var(--chart-1)" /><Bar dataKey="Leave" stackId="a" fill="var(--chart-3)" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></Panel>
      <Panel title="Department-wise distribution"><div className="h-48"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={departments} dataKey="value" nameKey="name" innerRadius={45} outerRadius={75}>{departments.map((d, i) => <Cell key={d.name} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></div><div className="grid grid-cols-2 gap-2 text-xs">{departments.map((d, i) => <div key={d.name} className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />{d.name}<b className="ml-auto">{d.value}</b></div>)}</div></Panel>
    </section>
    <section className="grid gap-4 lg:grid-cols-3">
      <Panel title="Quick actions" className="lg:col-span-2"><div className="grid gap-2 sm:grid-cols-2"><DemoLink section="employees">Add employee</DemoLink><DemoLink section="attendance">Review attendance</DemoLink><DemoLink section="leave">Approve leave</DemoLink><DemoLink section="claims">Review claims</DemoLink><DemoLink section="cashbook">Manage cash advances</DemoLink><DemoLink section="payroll">Process sample payroll</DemoLink><DemoLink section="field">View sample field GPS</DemoLink><DemoLink section="reports">Generate reports</DemoLink></div></Panel>
      <Celebrations data={data} />
    </section>
    <section className="grid gap-4 lg:grid-cols-2"><UpcomingHolidays data={data} /><RecentActivity data={data} /></section>
  </div>;
}

function EmployeeDashboard({ data }: { data: DemoData }) {
  const employee = data.employees.find((e) => e.id === "EMP001") ?? data.employees[0];
  const action = useDemoAction(); const [contact, setContact] = useState(false); const [message, setMessage] = useState("");
  if (!employee) return <Notice>Your demo employee profile is unavailable. Start a fresh demo.</Notice>;
  const T = today(); const month = currentMonth();
  const attendance = data.attendance.find((a) => a.employee_id === employee.id && a.work_date === T);
  const monthAtt = data.attendance.filter((a) => a.employee_id === employee.id && a.work_date.startsWith(month));
  const leaves = data.leaves.filter((l) => l.employee_id === employee.id);
  const used = leaves.filter((l) => l.leave_type === "Paid" && ["Approved", "Pending"].includes(l.status) && l.from_date.startsWith(month)).reduce((n, l) => n + workingDays(l.from_date, l.to_date), 0);
  const cash = cashBalance(data.cashbook.filter((c) => c.employee_id === employee.id && c.month === month));
  const latest = data.payroll.filter((p) => p.employee_id === employee.id).sort((a, b) => b.month.localeCompare(a.month))[0];
  const punch = async (kind: "check_in" | "check_out") => { try { await action.mutateAsync({ action: kind }); toast.success(kind === "check_in" ? "Sample check-in recorded" : "Sample checkout recorded", { description: "Server timestamp saved; no real GPS collected." }); } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); } };
  const send = async () => { try { await action.mutateAsync({ action: "contact_hr", message }); toast.success("Sample HR note recorded — nothing was sent"); setContact(false); setMessage(""); } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); } };
  return <div className="mx-auto max-w-6xl space-y-5">
    <section className="overflow-hidden rounded-2xl border bg-hero p-5 text-primary-foreground shadow-card sm:p-7"><div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs uppercase tracking-widest opacity-75">Employee self-service</p><h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">Good day, {employee.name.split(" ")[0]}.</h1><p className="mt-2 text-sm opacity-85">{employee.id} · {employee.designation} · {employee.department}</p><p className="mt-1 text-xs opacity-75">Reporting to {employee.manager_name ?? "Management"} · {employee.location}</p></div><span className="rounded-full border border-primary-foreground/30 px-3 py-1 text-xs"><FlaskConical className="mr-1 inline size-3" /> Fictional profile</span></div></section>
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      <Panel title="Today's attendance"><div className="flex items-center justify-between"><Tag>{attendance?.status ?? "Not checked in"}</Tag><CalendarCheck className="size-5 text-accent" /></div><div className="mt-3 grid grid-cols-2 gap-2 text-sm"><div>In <b className="block">{attendance?.check_in?.slice(0, 5) ?? "—"}</b></div><div>Out <b className="block">{attendance?.check_out?.slice(0, 5) ?? "—"}</b></div></div><p className="mt-2 text-xs text-muted-foreground">Working hours: <b>{hours(attendance?.check_in, attendance?.check_out)}</b></p><div className="mt-3 flex gap-2">{!attendance?.check_in && <Button size="sm" onClick={() => punch("check_in")} disabled={action.isPending}>Check In</Button>}{attendance?.check_in && !attendance.check_out && <Button size="sm" onClick={() => punch("check_out")} disabled={action.isPending}>Check Out</Button>}</div><p className="mt-2 text-[11px] text-muted-foreground">Simulated browser punch. No real GPS is collected.</p></Panel>
      <Panel title="Monthly attendance"><div className="grid grid-cols-3 gap-2 text-center"><div><b className="block text-xl">{monthAtt.filter((a) => ["Present", "Late"].includes(a.status)).length}</b><span className="text-xs text-muted-foreground">Present</span></div><div><b className="block text-xl">{monthAtt.filter((a) => a.status === "Late").length}</b><span className="text-xs text-muted-foreground">Late</span></div><div><b className="block text-xl">{monthAtt.filter((a) => a.status === "Absent").length}</b><span className="text-xs text-muted-foreground">Absent</span></div></div><Button asChild variant="link" className="mt-3 px-0"><Link to="/demo-workspace/$section" params={{ section: "attendance" }}>View My Attendance</Link></Button></Panel>
      <Panel title="Leave & reimbursements"><div className="flex justify-between text-sm"><span>Available paid leave</span><b>{Math.max(0, 2 - used)} days</b></div><div className="mt-2 flex justify-between text-sm"><span>Pending leave</span><b>{leaves.filter((l) => l.status === "Pending").length}</b></div><div className="mt-2 flex justify-between text-sm"><span>Claims in progress</span><b>{data.claims.filter((c) => c.employee_id === employee.id && !["Settled", "Rejected"].includes(c.status)).length}</b></div><Button asChild variant="link" className="mt-3 px-0"><Link to="/demo-workspace/$section" params={{ section: "leave" }}>Apply Leave</Link></Button></Panel>
      <Panel title="Cash advance & balance"><p className="text-xs text-muted-foreground">Sample monthly advance</p><p className="font-display text-xl font-bold">{INR(5000)}</p><p className="mt-2 text-xs text-muted-foreground">Cash in hand</p><p className="font-display text-2xl font-bold text-accent">{INR(cash.balance)}</p><Button asChild variant="link" className="mt-1 px-0"><Link to="/demo-workspace/$section" params={{ section: "cashbook" }}>View My Cash Book</Link></Button></Panel>
    </div>
    <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <Panel title="Quick actions" className="xl:col-span-2"><div className="grid gap-2 sm:grid-cols-2"><DemoLink section="attendance">Check In / Check Out</DemoLink><DemoLink section="leave">Apply Leave</DemoLink><DemoLink section="claims">Submit Reimbursement</DemoLink><DemoLink section="cashbook">Request Cash Advance</DemoLink><DemoLink section="cashbook">View My Cash Book</DemoLink><DemoLink section="documents">View My Documents</DemoLink><DemoLink section="handbook">View Employee Handbook</DemoLink><Button variant="outline" className="justify-between" onClick={() => setContact(true)}>Contact HR <MessageSquare className="size-4 text-accent" /></Button></div></Panel>
      <Panel title="Latest sample payslip">{latest ? <><p className="text-sm font-medium">{latest.month}</p><div className="mt-2 flex justify-between text-sm"><span>Net pay</span><b>{INR(latest.net)}</b></div><Button size="sm" className="mt-3" onClick={() => downloadPayslip(employee, latest)}><Download /> Download Sample Payslip</Button><p className="mt-2 text-[11px] text-muted-foreground">Illustrative only; no salary payment processed.</p></> : <p className="text-sm text-muted-foreground">No sample payslip yet.</p>}</Panel>
    </section>
    <section className="grid gap-4 lg:grid-cols-2"><UpcomingHolidays data={data} /><Panel title="Company announcements">{data.announcements.map((a) => <article key={a.id} className="border-t py-3 first:border-0"><h3 className="text-sm font-semibold">{a.title}</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">{a.body}</p></article>)}</Panel></section>
    <Dialog open={contact} onOpenChange={setContact}><DialogContent><DialogHeader><DialogTitle>Contact HR — demo only</DialogTitle></DialogHeader><Textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={500} placeholder="Write a fictional note for HR" /><Notice>This records demo activity only. No email, SMS or support message is sent.</Notice><Button onClick={send} disabled={message.trim().length < 3 || action.isPending}>Record sample note</Button></DialogContent></Dialog>
  </div>;
}

function hours(start?: string | null, end?: string | null) {
  if (!start) return "0h 00m";
  const finish = end ?? new Date().toTimeString().slice(0, 8);
  const mins = Math.max(0, Math.round((new Date(`2000-01-01T${finish}`).getTime() - new Date(`2000-01-01T${start}`).getTime()) / 60000));
  return `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, "0")}m`;
}

function UpcomingHolidays({ data }: { data: DemoData }) {
  const rows = data.holidays.filter((h) => h.holiday_date >= today()).slice(0, 4);
  return <Panel title="Upcoming holidays">{rows.map((h) => <div key={h.id} className="flex items-center gap-3 border-t py-2.5 first:border-0"><Gift className="size-4 text-accent" /><div><p className="text-sm font-medium">{h.name}</p><p className="text-xs text-muted-foreground">{shortDate(h.holiday_date)} · {h.region}</p></div></div>)}{!rows.length && <p className="text-sm text-muted-foreground">No upcoming sample holidays.</p>}</Panel>;
}

function Celebrations({ data }: { data: DemoData }) {
  const celebrations = data.employees.filter((e) => e.birth_month && e.birth_day).slice(0, 5);
  return <Panel title="Birthdays & work anniversaries">{celebrations.map((e) => <div key={e.id} className="flex items-center gap-3 border-t py-2 first:border-0"><Cake className="size-4 text-accent" /><div className="min-w-0"><p className="truncate text-sm font-medium">{e.name}</p><p className="text-xs text-muted-foreground">Birthday {e.birth_day} {new Date(2000, e.birth_month! - 1).toLocaleString("en-IN", { month: "short" })} · joined {new Date(`${e.joining_date}T00:00:00`).getFullYear()}</p></div></div>)}</Panel>;
}

function RecentActivity({ data }: { data: DemoData }) {
  return <Panel title="Recent HR activities">{data.activity.slice(0, 6).map((a) => <div key={a.id} className="flex items-start gap-3 border-t py-2.5 first:border-0"><CheckCircle2 className="mt-0.5 size-4 text-accent" /><div><p className="text-sm capitalize">{a.action.replace(/_/g, " ")} · {a.entity}</p><p className="text-xs text-muted-foreground">{a.actor_role.replace(/_/g, " ")} · {new Date(a.created_at).toLocaleString("en-IN")}</p></div></div>)}</Panel>;
}

export function EmployeeProfileCard({ employee }: { employee: DemoEmployee }) {
  return <Panel title="My profile"><div className="grid gap-3 text-sm sm:grid-cols-2"><div><span className="text-muted-foreground">Employee</span><b className="block">{employee.name} · {employee.id}</b></div><div><span className="text-muted-foreground">Role</span><b className="block">{employee.designation}</b></div><div><span className="text-muted-foreground">Department</span><b className="block">{employee.department}</b></div><div><span className="text-muted-foreground">Reporting manager</span><b className="block">{employee.manager_name}</b></div></div><Button asChild variant="link" className="mt-2 px-0"><Link to="/demo-workspace/$section" params={{ section: "documents" }}><FileText /> View my documents</Link></Button></Panel>;
}
