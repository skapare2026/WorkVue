// Pure, deterministic HR rules (no React, no storage) — covered by src/test/hr-logic.test.ts
export const addDays = (iso: string, n: number) => {
  const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
};
export const daysInclusive = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
export const rangesOverlap = (a1: string, a2: string, b1: string, b2: string) => a1 <= b2 && b1 <= a2;
export const dateRange = (from: string, to: string) => {
  const out: string[] = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out;
};

/* ---------- Leave (Phase 3: monthly credits) ---------- */
export const LEAVE_TYPES = ["Paid", "Unpaid", "Maternity"] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];
export type Leave = { id: string; empId: string; type: LeaveType; from: string; to: string; reason: string; status: "Pending" | "Approved" | "Rejected" };
export type LeavePolicy = { monthlyCredit: number; expiry: "year" | "month"; maternityDays: number };
export const DEFAULT_LEAVE_POLICY: LeavePolicy = { monthlyCredit: 2, expiry: "month", maternityDays: 182 };
/** Paid/Unpaid count working days (Sunday off); statutory maternity counts calendar days. */
export function leaveDays(l: Pick<Leave, "type" | "from" | "to">) {
  if (l.to < l.from) return 0;
  return l.type === "Maternity" ? daysInclusive(l.from, l.to) : dateRange(l.from, l.to).filter((d) => new Date(d + "T00:00:00Z").getUTCDay() !== 0).length;
}
/**
 * Paid-leave balance for the credit period containing `asOf`.
 * Credits accrue on the 1st of each month from the joining month; unused credit never carries past
 * the period end (year end, or month end when expiry = "month"). Statutory and unpaid leave are separate.
 */
export function creditBalance(o: { policy: LeavePolicy; joiningDate: string; asOf: string; leaves: Leave[]; empId: string; excludeId?: string; includePending?: boolean }) {
  const { policy, asOf } = o;
  const periodStart = policy.expiry === "month" ? asOf.slice(0, 8) + "01" : asOf.slice(0, 5) + "01-01";
  const periodEnd = policy.expiry === "month" ? addDays(addDays(asOf.slice(0, 8) + "01", 32).slice(0, 8) + "01", -1) : asOf.slice(0, 5) + "12-31";
  const from = o.joiningDate > periodStart ? o.joiningDate : periodStart;
  const months = asOf < from ? 0 : (Number(asOf.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(asOf.slice(5, 7)) - Number(from.slice(5, 7)) + 1;
  const credited = months * policy.monthlyCredit;
  const used = o.leaves.filter((l) => l.empId === o.empId && l.type === "Paid" && l.id !== o.excludeId && (l.status === "Approved" || (o.includePending && l.status === "Pending")) && l.from >= periodStart && l.from <= periodEnd)
    .reduce((s, l) => s + leaveDays(l), 0);
  return { credited, used, available: credited - used, periodStart, periodEnd };
}
/** Returns an error message, or null when the leave can be applied/approved. */
export function leaveConflict(leaves: Leave[], l: Pick<Leave, "id" | "empId" | "type" | "from" | "to">, ctx: { policy: LeavePolicy; joiningDate: string } = { policy: DEFAULT_LEAVE_POLICY, joiningDate: "2000-01-01" }) {
  if (l.to < l.from) return "End date is before start date.";
  const clash = leaves.find((x) => x.id !== l.id && x.empId === l.empId && x.status === "Approved" && rangesOverlap(x.from, x.to, l.from, l.to));
  if (clash) return `Overlaps approved leave ${clash.from} → ${clash.to}.`;
  const n = leaveDays(l);
  if (n === 0) return "Selected dates fall only on the weekly off.";
  if (l.type === "Paid") {
    const b = creditBalance({ ...ctx, asOf: l.from, leaves, empId: l.empId, excludeId: l.id });
    if (n > b.available) return `Insufficient paid leave: ${b.available} day(s) available until ${b.periodEnd}, ${n} requested. Use Unpaid leave for the rest.`;
  }
  if (l.type === "Maternity" && n > ctx.policy.maternityDays) return `Statutory maternity leave is limited to ${ctx.policy.maternityDays} days.`;
  return null;
}
/** Approved unpaid leave working days in [from, to] — added to payroll loss-of-pay. */
export const unpaidLeaveDays = (leaves: Leave[], empId: string, from: string, to: string) =>
  leaves.filter((l) => l.empId === empId && l.type === "Unpaid" && l.status === "Approved" && rangesOverlap(l.from, l.to, from, to))
    .reduce((s, l) => s + leaveDays({ type: "Unpaid", from: l.from > from ? l.from : from, to: l.to < to ? l.to : to }), 0);
export const onLeave = (leaves: Leave[], empId: string, date: string) =>
  leaves.some((l) => l.empId === empId && l.status === "Approved" && l.from <= date && date <= l.to);

/* ---------- Shifts ---------- */
export const SHIFTS = {
  General: { start: 9, end: 18 },
  Morning: { start: 6, end: 14 },
  Evening: { start: 14, end: 22 },
  "Field Service": { start: 8, end: 17 },
} as const;
export type ShiftName = keyof typeof SHIFTS;
export type ShiftAssign = { id: string; empId: string; date: string; shift: ShiftName };
export function shiftConflicts(all: ShiftAssign[], s: Omit<ShiftAssign, "id">) {
  const a = SHIFTS[s.shift];
  return all.filter((x) => x.empId === s.empId && x.date === s.date && SHIFTS[x.shift].start < a.end && a.start < SHIFTS[x.shift].end);
}

/* ---------- Field allocation ---------- */
export type Cert = { name: string; expiry: string };
export type FieldProfile = { empId: string; region: string; skills: string[]; certs: Cert[]; evInstalls: number };
export type FieldAssign = { id: string; empId: string; projectId: string; skill: string; location: string; from: string; to: string; override?: string };
export type Candidate = { empId: string; eligible: boolean; score: number; reasons: string[]; blockers: string[]; conflictIds: string[] };

export function rankCandidates(opts: {
  profiles: FieldProfile[]; activeIds: Set<string>; leaves: Leave[]; shifts: ShiftAssign[]; assigns: FieldAssign[];
  skill: string; location: string; from: string; to: string; joinYears: Record<string, number>;
}): Candidate[] {
  const { profiles, activeIds, leaves, shifts, assigns, skill, location, from, to } = opts;
  return profiles.filter((p) => p.skills.includes(skill)).map((p) => {
    const reasons: string[] = []; const blockers: string[] = [];
    if (!activeIds.has(p.empId)) blockers.push("Employee is inactive");
    const lv = leaves.find((l) => l.empId === p.empId && l.status === "Approved" && rangesOverlap(l.from, l.to, from, to));
    if (lv) blockers.push(`On approved ${lv.type} leave ${lv.from} → ${lv.to}`);
    const clash = assigns.filter((a) => a.empId === p.empId && rangesOverlap(a.from, a.to, from, to));
    clash.forEach((a) => blockers.push(`Already assigned to ${a.projectId} ${a.from} → ${a.to}`));
    const sh = shifts.find((s) => s.empId === p.empId && s.date >= from && s.date <= to && s.shift !== "Field Service");
    if (sh) blockers.push(`Rostered on ${sh.shift} shift on ${sh.date}`);
    const expired = p.certs.filter((c) => c.expiry < to);
    if (expired.length) blockers.push(`Certification expires before job ends: ${expired.map((c) => c.name).join(", ")}`);
    let score = 0;
    if (p.region === location) { score += 40; reasons.push(`Based in ${location} (+40)`); }
    const ev = Math.min(30, p.evInstalls); if (ev) { score += ev; reasons.push(`${p.evInstalls} EV installs (+${ev})`); }
    const valid = p.certs.length - expired.length; if (valid) { score += valid * 5; reasons.push(`${valid} valid certification(s) (+${valid * 5})`); }
    const yrs = Math.min(10, (opts.joinYears[p.empId] ?? 0) * 2); if (yrs) { score += yrs; reasons.push(`Tenure (+${yrs})`); }
    return { empId: p.empId, eligible: blockers.length === 0, score, reasons, blockers, conflictIds: clash.map((a) => a.id) };
  }).sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.score - a.score || a.empId.localeCompare(b.empId));
}

/* ---------- Payroll (illustrative only) ---------- */
export function payroll(monthlyGross: number, lopDays = 0) {
  const basic = Math.round(monthlyGross * 0.5);
  const hra = Math.round(monthlyGross * 0.2);
  const conveyance = 1600;
  const special = monthlyGross - basic - hra - conveyance;
  const pf = Math.min(1800, Math.round(basic * 0.12));
  const pt = 200;
  const tds = monthlyGross > 50000 ? Math.round(monthlyGross * 0.05) : 0;
  const lop = Math.round((monthlyGross / 30) * lopDays);
  const deductions = pf + pt + tds + lop;
  return { gross: monthlyGross, basic, hra, conveyance, special, pf, pt, tds, lop, deductions, net: monthlyGross - deductions };
}

/* ---------- Attendance & LOP (Phase 2) ---------- */
export type ShiftPolicy = { start: string; end: string; graceMinutes: number; maxGrace: number };
export const DEFAULT_POLICY: ShiftPolicy = { start: "10:00", end: "19:00", graceMinutes: 15, maxGrace: 3 };
export type AttRecord = { empId: string; date: string; checkIn: string | null; checkOut: string | null; autoClosed: boolean; correctedStatus: string | null; correctionReason: string | null };
export type DayStatus = "Present" | "Late" | "Half Day" | "Absent" | "Leave" | "Weekly Off" | "Not checked in";
export type DayEval = { status: DayStatus; lateMinutes: number; usedGrace: boolean; needsRegularization: boolean; autoClosed: boolean; record?: AttRecord };
export const toMin = (t: string) => { const [h = "0", m = "0"] = t.split(":"); return Number(h) * 60 + Number(m); };
export const isWeeklyOff = (date: string) => new Date(date + "T00:00:00Z").getUTCDay() === 0; // Sunday
export const cycleOf = (date: string) => date.slice(0, 7); // calendar month

/**
 * Evaluates every day of one employee's month in date order, so the grace counter
 * is consumed chronologically: the first `maxGrace` check-ins within grace count as Present,
 * later ones (and any check-in beyond grace) are Late and need HR regularization.
 */
export function evaluateMonth(o: { policy: ShiftPolicy; empId: string; dates: string[]; records: AttRecord[]; regularizedDates: Set<string>; leaveDates: Set<string>; today: string }) {
  const { policy, dates, today } = o;
  const byDate = new Map(o.records.filter((r) => r.empId === o.empId).map((r) => [r.date, r]));
  const out = new Map<string, DayEval>();
  const graceUsed = new Map<string, number>();
  for (const date of [...dates].sort()) {
    const r = byDate.get(date);
    const base = { lateMinutes: 0, usedGrace: false, needsRegularization: false, autoClosed: !!r?.autoClosed, ...(r ? { record: r } : {}) };
    if (r?.correctedStatus) { out.set(date, { ...base, status: r.correctedStatus as DayStatus }); continue; }
    if (o.leaveDates.has(date)) { out.set(date, { ...base, status: "Leave" }); continue; }
    if (!r?.checkIn) {
      const status: DayStatus = isWeeklyOff(date) ? "Weekly Off" : date >= today ? "Not checked in" : "Absent";
      out.set(date, { ...base, status: o.regularizedDates.has(date) && status === "Absent" ? "Present" : status }); continue;
    }
    const late = Math.max(0, toMin(r.checkIn) - toMin(policy.start));
    if (late === 0 || o.regularizedDates.has(date)) { out.set(date, { ...base, lateMinutes: late, status: "Present" }); continue; }
    const c = cycleOf(date); const used = graceUsed.get(c) ?? 0;
    if (late <= policy.graceMinutes && used < policy.maxGrace) {
      graceUsed.set(c, used + 1);
      out.set(date, { ...base, lateMinutes: late, usedGrace: true, status: "Present" });
    } else out.set(date, { ...base, lateMinutes: late, status: "Late", needsRegularization: true });
  }
  return { days: out, graceUsed };
}

/** LOP is only proposed — HR must approve before payroll. Absent = 1 day, unregularized Late = 0.5 day. */
export function proposeLop(days: Map<string, DayEval>, pendingRegDates: Set<string>) {
  const out: { date: string; days: number; reason: string }[] = [];
  for (const [date, d] of days) {
    if (pendingRegDates.has(date)) continue;
    if (d.status === "Absent") out.push({ date, days: 1, reason: "Absent without approved leave or regularization" });
    else if (d.status === "Late") out.push({ date, days: 0.5, reason: `Late by ${d.lateMinutes} min beyond grace allowance` });
  }
  return out;
}
