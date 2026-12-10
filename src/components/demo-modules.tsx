import type { DemoData } from "@/lib/demo-view";
import { AttendanceModule, DocumentsModule, EmployeesModule, FieldModule, LeaveModule, ReportsModule, SettingsModule } from "@/components/demo-people-modules";
import { CashbookModule, ClaimsModule, PayrollModule } from "@/components/demo-finance-modules";
import { Panel } from "@/components/kit";

export function DemoModule({ section, data }: { section: string; data: DemoData }) {
  const isHr = data.session.role === "hr_admin";
  if (section === "employees" && isHr) return <EmployeesModule data={data} />;
  if (section === "attendance") return <AttendanceModule data={data} />;
  if (section === "leave") return <LeaveModule data={data} />;
  if (section === "payroll") return <PayrollModule data={data} />;
  if (section === "claims") return <ClaimsModule data={data} />;
  if (section === "cashbook") return <CashbookModule data={data} />;
  if (section === "field") return <FieldModule data={data} />;
  if (section === "documents") return <DocumentsModule data={data} />;
  if (section === "handbook") return <DocumentsModule data={data} handbook />;
  if (section === "reports" && isHr) return <ReportsModule data={data} />;
  if (section === "settings" && isHr) return <SettingsModule data={data} />;
  return <Panel title="Module unavailable"><p className="text-sm text-muted-foreground">This module is not available to the current demo role or workspace configuration.</p></Panel>;
}
