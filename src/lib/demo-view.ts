import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getDemoData, getDemoSession, runDemoAction, type DemoActionInput } from "@/lib/demo.functions";

export const DEMO_SESSION_KEY = ["workvue-demo-session"] as const;
export const DEMO_DATA_KEY = ["workvue-demo-data"] as const;

export function useDemoSession() {
  return useQuery({ queryKey: DEMO_SESSION_KEY, queryFn: () => getDemoSession(), retry: false });
}

export function useDemoData() {
  return useQuery({ queryKey: DEMO_DATA_KEY, queryFn: () => getDemoData(), retry: false });
}

export function useDemoAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: DemoActionInput) => runDemoAction({ data: payload }),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: DEMO_DATA_KEY }),
        qc.invalidateQueries({ queryKey: DEMO_SESSION_KEY }),
        qc.invalidateQueries({ queryKey: ["demo-admin"] }),
      ]);
    },
  });
}

export type DemoData = Awaited<ReturnType<typeof getDemoData>>;
export type DemoSession = NonNullable<Awaited<ReturnType<typeof getDemoSession>>>;
export type DemoEmployee = DemoData["employees"][number];
export type DemoClaim = DemoData["claims"][number];
export type DemoAttendance = DemoData["attendance"][number];

export const INR = (value: number | string) => `₹${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
export const currentMonth = () => new Date().toISOString().slice(0, 7);
export const today = () => new Date().toISOString().slice(0, 10);

export function workingDays(from: string, to: string) {
  let count = 0;
  const start = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  for (let d = start; d <= end; d = new Date(d.getTime() + 86_400_000)) if (d.getUTCDay() !== 0) count++;
  return count;
}

export function cashBalance(entries: DemoData["cashbook"]) {
  const credits = entries.filter((e) => ["advance", "top_up", "carry_forward"].includes(e.kind)).reduce((n, e) => n + Number(e.amount), 0);
  const debits = entries.filter((e) => ["expense", "return"].includes(e.kind)).reduce((n, e) => n + Number(e.amount), 0);
  return { credits, debits, balance: credits - debits };
}

export function csvCell(value: unknown) {
  if (typeof value === "number") return String(value);
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function downloadText(name: string, body: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = name; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeHtml(value: unknown) {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function downloadPayslip(employee: DemoEmployee, row: DemoData["payroll"][number]) {
  const details = row.details as Record<string, number>;
  const html = `<html><body style="font-family:sans-serif;max-width:680px;margin:40px auto"><h1>WORKVUE Demo Company — Sample Payslip</h1><p><b>FICTIONAL / ILLUSTRATIVE — NOT A STATUTORY PAYSLIP</b></p><p>${escapeHtml(employee.name)} (${escapeHtml(employee.id)}) · ${escapeHtml(employee.designation)} · ${escapeHtml(row.month)}</p><p>Basic: ₹${Number(details["basic"] ?? 0).toLocaleString("en-IN")}<br>HRA: ₹${Number(details["hra"] ?? 0).toLocaleString("en-IN")}<br>Gross: ₹${Number(row.gross).toLocaleString("en-IN")}</p><p>Illustrative deductions: ₹${Number(row.deductions).toLocaleString("en-IN")}</p><h2>Net pay: ₹${Number(row.net).toLocaleString("en-IN")}</h2><p>No salary payment has been processed. Fictional data only.</p></body></html>`;
  downloadText(`sample-payslip-${employee.id}-${row.month}.html`, html, "text/html");
}
