/** Public demo personas. Authentication aliases are generated privately for every isolated visitor session. */
export const DEMO_ROLES = [
  { key: "hr_admin", label: "HR Administrator", desc: "Explore workforce management, attendance, payroll, approvals, reimbursements, employee cash book and reports." },
  { key: "employee", label: "Employee", desc: "Explore attendance, leave applications, claims, payslips, employee handbook and employee self-service." },
] as const;
export type DemoRoleKey = (typeof DEMO_ROLES)[number]["key"];

export const INDUSTRIES = ["IT & Technology", "Manufacturing", "Engineering", "Healthcare", "Retail", "Construction", "Oil & Gas", "Logistics", "Staffing", "Professional Services", "Electrical & EV", "Facility Services", "Other"];
export const EMPLOYEE_COUNTS = ["1–50", "51–200", "201–500", "501–1,000", "1,000+"];

const FREE_DOMAINS = ["gmail.com", "yahoo.com", "yahoo.co.in", "hotmail.com", "outlook.com", "live.com", "icloud.com", "aol.com", "proton.me", "protonmail.com", "rediffmail.com", "ymail.com", "gmx.com", "mail.com"];
/** Official (work) email = not a free consumer mailbox. */
export function isOfficialEmail(email: string) {
  const d = email.trim().toLowerCase().split("@")[1] ?? "";
  return d.includes(".") && !FREE_DOMAINS.includes(d);
}
