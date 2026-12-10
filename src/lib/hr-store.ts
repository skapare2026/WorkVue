import { useSyncExternalStore } from "react";
import {
  addDays, type Leave, type LeaveType, type ShiftAssign, type ShiftName,
  type FieldProfile, type FieldAssign, onLeave,
} from "./hr-logic";

export const DEPARTMENTS = [
  "HR", "Finance", "Sales", "Operations", "Engineering",
  "EV Charger Installation", "Field Maintenance", "Customer Support",
] as const;
export const LOCATIONS = ["Pune HQ", "Mumbai Office", "Chakan Plant", "Bengaluru Hub", "Field — West Zone"];
export const EMP_TYPES = ["Full-time", "Contract", "Intern"] as const;

export type Employee = {
  id: string; name: string; designation: string; department: string; managerId: string | null;
  joiningDate: string; location: string; employmentType: string; status: "Active" | "Inactive";
  email: string; phone: string;
};
export type { LeaveType };
export type ChecklistItem = { label: string; done: boolean };
export type Onboarding = { tasks: ChecklistItem[]; docs: (ChecklistItem & { ref: string })[] };
export type AttOverride = { status: AttStatus; reason: string; at: string };
export type AttStatus = "Present" | "Absent" | "Half Day" | "Leave";
export type Project = { id: string; name: string; client: string; location: string; skill: string };
export type Role = "HR Admin" | "Manager" | "Employee";
export type State = {
  employees: Employee[]; onboarding: Record<string, Onboarding>;
  attendance: Record<string, AttOverride>; leaves: Leave[]; shifts: ShiftAssign[];
  profiles: FieldProfile[]; projects: Project[]; assigns: FieldAssign[];
  salaries: Record<string, number>; role: Role;
};
export const todayISO = () => new Date().toISOString().slice(0, 10);
export const SKILLS = ["EV AC Charger Install", "EV DC Fast Charger", "Electrical Maintenance", "HV Safety Work", "Site Survey"];
export const REGIONS = ["Pune", "Mumbai", "Nashik", "Bengaluru"];

const ROWS: [string, string, string, string | null, string][] = [
  ["Anika Nair", "HR Director", "HR", null, "2016-04-11"],
  ["Rohan Mehta", "HR Executive", "HR", "EMP001", "2021-07-01"],
  ["Sara D'Souza", "Talent Acquisition Lead", "HR", "EMP001", "2019-02-18"],
  ["Vikram Iyer", "Finance Manager", "Finance", "EMP001", "2017-09-04"],
  ["Neha Kulkarni", "Accounts Executive", "Finance", "EMP004", "2022-03-14"],
  ["Arjun Patil", "Payroll Analyst", "Finance", "EMP004", "2023-01-09"],
  ["Meera Joshi", "Head of Sales", "Sales", "EMP001", "2018-06-25"],
  ["Kabir Shah", "Sales Manager — West", "Sales", "EMP007", "2020-08-17"],
  ["Tanvi Rao", "Inside Sales Executive", "Sales", "EMP008", "2024-02-05"],
  ["Dev Malhotra", "Key Account Executive", "Sales", "EMP008", "2026-10-19"],
  ["Pooja Deshmukh", "Operations Head", "Operations", "EMP001", "2017-11-20"],
  ["Imran Sheikh", "Logistics Coordinator", "Operations", "EMP011", "2021-05-10"],
  ["Lata Pawar", "Store Supervisor", "Operations", "EMP011", "2019-10-01"],
  ["Siddharth Menon", "Engineering Manager", "Engineering", "EMP001", "2016-12-12"],
  ["Ananya Gupta", "Electrical Design Engineer", "Engineering", "EMP014", "2020-01-27"],
  ["Rahul Verma", "Firmware Engineer", "Engineering", "EMP014", "2022-09-19"],
  ["Ishita Bose", "QA Engineer", "Engineering", "EMP014", "2026-10-26"],
  ["Manoj Yadav", "EV Installation Lead", "EV Charger Installation", "EMP011", "2019-03-11"],
  ["Suresh Gaikwad", "EV Charger Technician", "EV Charger Installation", "EMP018", "2021-11-08"],
  ["Farhan Qureshi", "EV Charger Technician", "EV Charger Installation", "EMP018", "2023-06-12"],
  ["Ritika Chavan", "Site Survey Engineer", "EV Charger Installation", "EMP018", "2026-11-02"],
  ["Ganesh Shinde", "Field Maintenance Lead", "Field Maintenance", "EMP011", "2018-08-06"],
  ["Ajay Thakur", "Field Service Engineer", "Field Maintenance", "EMP022", "2020-04-20"],
  ["Nitin Jadhav", "Field Service Engineer", "Field Maintenance", "EMP022", "2022-07-25"],
  ["Prakash More", "Maintenance Technician", "Field Maintenance", "EMP022", "2024-05-13"],
  ["Divya Pillai", "Customer Support Manager", "Customer Support", "EMP007", "2019-12-02"],
  ["Karan Bhatia", "Support Executive", "Customer Support", "EMP026", "2022-02-21"],
  ["Sneha Kamat", "Support Executive", "Customer Support", "EMP026", "2023-09-04"],
  ["Aditya Kale", "Service Desk Analyst", "Customer Support", "EMP026", "2025-01-15"],
  ["Zoya Khan", "HR Intern", "HR", "EMP002", "2026-10-21"],
];

const TASKS = ["Offer letter accepted", "Workstation & laptop assigned", "Company email created", "HR induction completed", "Safety training completed", "Manager introduction"];
const DOCS = ["Signed offer letter", "ID proof (verified — not stored)", "Educational certificates", "Previous employment letter", "Passport photo", "Emergency contact form"];

const pad = (n: number) => `EMP${String(n).padStart(3, "0")}`;
export function newOnboarding(progress = 0): Onboarding {
  return {
    tasks: TASKS.map((label, i) => ({ label, done: i < progress })),
    docs: DOCS.map((label, i) => ({ label, done: i < progress - 1, ref: `DOC-DEMO-${1000 + i}` })),
  };
}

function seed(): State {
  const employees = ROWS.map(([name, designation, department, managerId, joiningDate], i): Employee => ({
    id: pad(i + 1), name, designation, department, managerId, joiningDate,
    location: department.includes("Field") || department.includes("EV") ? "Field — West Zone" : LOCATIONS[i % 4]!,
    employmentType: designation.includes("Intern") ? "Intern" : i % 9 === 5 ? "Contract" : "Full-time",
    status: i === 12 || i === 24 ? "Inactive" : "Active",
    email: `${name.toLowerCase().replace(/[^a-z ]/g, "").split(" ").join(".")}@workvue-demo.example`,
    phone: `+91 90000 ${String(10001 + i * 37).slice(-5)}`,
  }));
  const onboarding: Record<string, Onboarding> = {};
  employees.filter((e) => e.joiningDate >= "2026-10-01").forEach((e, i) => (onboarding[e.id] = newOnboarding([2, 4, 1, 5, 3][i % 5])));
  const T = todayISO();
  const leaves: Leave[] = [
    { id: "LV001", empId: "EMP019", type: "Paid", from: T, to: addDays(T, 1), reason: "Family function", status: "Approved" },
    { id: "LV002", empId: "EMP009", type: "Unpaid", from: T, to: T, reason: "Fever", status: "Approved" },
    { id: "LV003", empId: "EMP024", type: "Paid", from: addDays(T, 3), to: addDays(T, 6), reason: "Vacation", status: "Approved" },
    { id: "LV004", empId: "EMP016", type: "Paid", from: addDays(T, 2), to: addDays(T, 2), reason: "Personal work", status: "Pending" },
    { id: "LV005", empId: "EMP027", type: "Unpaid", from: addDays(T, 1), to: addDays(T, 2), reason: "Medical appointment", status: "Pending" },
    { id: "LV006", empId: "EMP005", type: "Paid", from: addDays(T, 10), to: addDays(T, 14), reason: "Travel", status: "Pending" },
    { id: "LV007", empId: "EMP023", type: "Paid", from: addDays(T, -5), to: addDays(T, -4), reason: "Personal", status: "Approved" },
  ];
  const shifts: ShiftAssign[] = [];
  employees.forEach((e, i) => {
    const sh: ShiftName = e.department.includes("Field") || e.department.includes("EV") ? "Field Service"
      : e.department === "Operations" ? (i % 2 ? "Morning" : "Evening") : e.department === "Customer Support" ? (i % 2 ? "Morning" : "Evening") : "General";
    for (let d = 0; d < 7; d++) shifts.push({ id: `SH${e.id}-${d}`, empId: e.id, date: addDays(T, d), shift: sh });
  });
  const exp = (n: number) => addDays(T, n);
  const profiles: FieldProfile[] = [
    { empId: "EMP018", region: "Pune", skills: ["EV AC Charger Install", "EV DC Fast Charger", "HV Safety Work"], certs: [{ name: "Electrical Supervisor Licence", expiry: exp(400) }, { name: "HV Safety", expiry: exp(20) }], evInstalls: 64 },
    { empId: "EMP019", region: "Pune", skills: ["EV AC Charger Install", "Electrical Maintenance"], certs: [{ name: "Wireman Licence", expiry: exp(300) }], evInstalls: 38 },
    { empId: "EMP020", region: "Mumbai", skills: ["EV AC Charger Install", "EV DC Fast Charger"], certs: [{ name: "Wireman Licence", expiry: exp(12) }, { name: "DC Charger OEM Training", expiry: exp(500) }], evInstalls: 27 },
    { empId: "EMP021", region: "Nashik", skills: ["Site Survey", "EV AC Charger Install"], certs: [{ name: "Site Safety Induction", expiry: exp(-3) }], evInstalls: 6 },
    { empId: "EMP022", region: "Pune", skills: ["Electrical Maintenance", "HV Safety Work"], certs: [{ name: "Electrical Supervisor Licence", expiry: exp(220) }], evInstalls: 12 },
    { empId: "EMP023", region: "Mumbai", skills: ["Electrical Maintenance", "EV AC Charger Install"], certs: [{ name: "Wireman Licence", expiry: exp(180) }], evInstalls: 19 },
    { empId: "EMP024", region: "Pune", skills: ["Electrical Maintenance", "EV DC Fast Charger"], certs: [{ name: "HV Safety", expiry: exp(25) }], evInstalls: 15 },
    { empId: "EMP025", region: "Bengaluru", skills: ["Electrical Maintenance"], certs: [{ name: "Wireman Licence", expiry: exp(90) }], evInstalls: 2 },
    { empId: "EMP015", region: "Pune", skills: ["Site Survey", "EV DC Fast Charger"], certs: [{ name: "Chartered Electrical Engineer", expiry: exp(700) }], evInstalls: 9 },
  ];
  const projects: Project[] = [
    { id: "PRJ-101", name: "Greenway Mall — 12 AC chargers", client: "Greenway Retail (fictional)", location: "Pune", skill: "EV AC Charger Install" },
    { id: "PRJ-102", name: "Expressway Plaza — DC fast hub", client: "Sahyadri Highways (fictional)", location: "Mumbai", skill: "EV DC Fast Charger" },
    { id: "PRJ-103", name: "Lakeview Society — 8 home chargers", client: "Lakeview CHS (fictional)", location: "Nashik", skill: "EV AC Charger Install" },
    { id: "PRJ-104", name: "TechPark Substation AMC", client: "Orbit TechPark (fictional)", location: "Bengaluru", skill: "Electrical Maintenance" },
  ];
  const assigns: FieldAssign[] = [
    { id: "FA001", empId: "EMP018", projectId: "PRJ-101", skill: "EV AC Charger Install", location: "Pune", from: T, to: addDays(T, 2) },
    { id: "FA002", empId: "EMP020", projectId: "PRJ-102", skill: "EV DC Fast Charger", location: "Mumbai", from: addDays(T, 4), to: addDays(T, 8) },
    { id: "FA003", empId: "EMP023", projectId: "PRJ-101", skill: "Electrical Maintenance", location: "Pune", from: addDays(T, -10), to: addDays(T, -8) },
  ];
  const salaries: Record<string, number> = {};
  employees.forEach((e, i) => {
    const d = e.designation;
    salaries[e.id] = /Director|Head/.test(d) ? 210000 : /Manager|Lead/.test(d) ? 120000 : /Intern/.test(d) ? 18000 : /Engineer|Analyst/.test(d) ? 65000 + (i % 4) * 5000 : 38000 + (i % 5) * 3000;
  });
  return { employees, onboarding, attendance: {}, leaves, shifts, profiles, projects, assigns, salaries, role: "HR Admin" };
}

/** Deterministic simulated attendance (no biometric/GPS). */
function hash(s: string) { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
export function attendanceOf(st: State, empId: string, date: string): { status: AttStatus; corrected?: AttOverride } {
  const o = st.attendance[`${date}|${empId}`];
  if (o) return { status: o.status, corrected: o };
  if (onLeave(st.leaves, empId, date)) return { status: "Leave" };
  const h = hash(empId + date) % 100;
  return { status: h < 6 ? "Absent" : h < 10 ? "Half Day" : "Present" };
}
export function dashboardStats(st: State, date = todayISO()) {
  const active = st.employees.filter((e) => e.status === "Active");
  const att = active.map((e) => attendanceOf(st, e.id, date).status);
  const field = active.filter((e) => /Field|EV/.test(e.department) && !onLeave(st.leaves, e.id, date)
    && !st.assigns.some((a) => a.empId === e.id && a.from <= date && date <= a.to));
  return {
    total: st.employees.length, active: active.length,
    present: att.filter((s) => s === "Present" || s === "Half Day").length,
    absent: att.filter((s) => s === "Absent").length,
    leave: att.filter((s) => s === "Leave").length,
    pending: st.leaves.filter((l) => l.status === "Pending").length,
    fieldAvailable: field.length, fieldTotal: active.filter((e) => /Field|EV/.test(e.department)).length,
  };
}
export function expiringCerts(st: State, days = 30, date = todayISO()) {
  const lim = addDays(date, days);
  return st.profiles.flatMap((p) => p.certs.filter((c) => c.expiry <= lim).map((c) => ({ empId: p.empId, ...c, expired: c.expiry < date })));
}

const KEY = "skapare-hrms-demo-v2";
/** A real customer workspace starts empty — sample records belong only to demo organizations. */
export function emptyState(): State {
  return { employees: [], onboarding: {}, attendance: {}, leaves: [], shifts: [], profiles: [], projects: [], assigns: [], salaries: {}, role: "Employee" };
}
let state: State = emptyState();
let tenant: string | null = null;
let tenantDemo = false;
const subs = new Set<() => void>();
const notify = () => subs.forEach((f) => f());

function set(next: State) {
  state = next;
  if (tenant && typeof window !== "undefined") localStorage.setItem(`${KEY}:${tenant}`, JSON.stringify(state));
  notify();
}

/** Bind the store to the signed-in user's verified organization; data never crosses organizations. */
export function bindTenant(companyId: string, isDemo: boolean) {
  if (tenant === companyId) return;
  tenant = companyId; tenantDemo = isDemo;
  let next: State | null = null;
  try { const raw = localStorage.getItem(`${KEY}:${companyId}`); if (raw) next = JSON.parse(raw); } catch { /* ignore */ }
  if (!next && isDemo) { try { const legacy = localStorage.getItem(KEY); if (legacy) next = JSON.parse(legacy); } catch { /* ignore */ } }
  state = next ?? (isDemo ? seed() : emptyState());
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  notify();
}
export const boundTenant = () => tenant;
/** Called on sign-out / account switch: drop all in-memory organization data. */
export function clearTenant() {
  tenant = null; tenantDemo = false; state = emptyState(); notify();
}

export function useHR() {
  return useSyncExternalStore(
    (f) => { subs.add(f); return () => subs.delete(f); },
    () => state,
    () => state,
  );
}

export const hr = {
  upsert(e: Employee, salary?: number) {
    const exists = state.employees.some((x) => x.id === e.id);
    set({
      ...state,
      employees: exists ? state.employees.map((x) => (x.id === e.id ? e : x)) : [...state.employees, e],
      onboarding: exists ? state.onboarding : { ...state.onboarding, [e.id]: newOnboarding(0) },
      salaries: salary ? { ...state.salaries, [e.id]: salary } : state.salaries,
    });
  },
  nextId: () => pad(Math.max(0, ...state.employees.map((e) => +e.id.slice(3) || 0)) + 1),
  toggleStatus(id: string) {
    set({ ...state, employees: state.employees.map((e) => e.id === id ? { ...e, status: e.status === "Active" ? "Inactive" : "Active" } : e) });
  },
  toggleItem(id: string, kind: "tasks" | "docs", idx: number) {
    const ob = state.onboarding[id]; if (!ob) return;
    const list = ob[kind].map((t, i) => (i === idx ? { ...t, done: !t.done } : t));
    set({ ...state, onboarding: { ...state.onboarding, [id]: { ...ob, [kind]: list } } });
  },
  startOnboarding(id: string) { set({ ...state, onboarding: { ...state.onboarding, [id]: newOnboarding(0) } }); },
  completeOnboarding(id: string) {
    const o = { ...state.onboarding }; delete o[id]; set({ ...state, onboarding: o });
  },
  reset() { set(tenantDemo ? seed() : { ...emptyState(), employees: state.employees, leaves: state.leaves }); },
  /** Mirror of the organization's employee records from the database (non-demo workspaces). */
  setEmployees(employees: Employee[]) { set({ ...state, employees }); },
  setRole(role: Role) { set({ ...state, role }); },
  correctAttendance(empId: string, date: string, status: AttStatus, reason: string) {
    set({ ...state, attendance: { ...state.attendance, [`${date}|${empId}`]: { status, reason, at: new Date().toISOString() } } });
  },
  /** Leave lives in the backend; this mirrors it so field allocation, attendance and the assistant see it. */
  setLeaves(leaves: Leave[]) { set({ ...state, leaves }); },
  assignShift(empId: string, date: string, shift: ShiftName, replace: boolean) {
    const rest = replace ? state.shifts.filter((s) => !(s.empId === empId && s.date === date)) : state.shifts;
    set({ ...state, shifts: [...rest, { id: `SH${Date.now()}`, empId, date, shift }] });
  },
  removeShift(id: string) { set({ ...state, shifts: state.shifts.filter((s) => s.id !== id) }); },
  addAssignment(a: Omit<FieldAssign, "id">, resolveIds: string[] = []) {
    set({ ...state, assigns: [...state.assigns.filter((x) => !resolveIds.includes(x.id)), { ...a, id: `FA${Date.now() % 100000}` }] });
  },
  removeAssignment(id: string) { set({ ...state, assigns: state.assigns.filter((a) => a.id !== id) }); },
  updateProfile(p: FieldProfile) {
    const has = state.profiles.some((x) => x.empId === p.empId);
    set({ ...state, profiles: has ? state.profiles.map((x) => (x.empId === p.empId ? p : x)) : [...state.profiles, p] });
  },
};

export const progressOf = (o: Onboarding) => {
  const all = [...o.tasks, ...o.docs];
  return Math.round((all.filter((t) => t.done).length / all.length) * 100);
};
