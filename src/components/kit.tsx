import type { ReactNode, SelectHTMLAttributes, InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function PageHeader({ title, desc, children }: { title: string; desc?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl font-bold">{title}</h1>
        {desc && <p className="text-sm text-muted-foreground">{desc}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
export function Panel({ title, children, className, action }: { title?: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={cn("rounded-xl border bg-card p-4 shadow-card md:p-5", className)}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="font-display font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
const field = "h-9 w-full rounded-md border border-input bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";
export function Sel({ options, className, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { options: (string | [string, string])[] }) {
  return (
    <select {...p} className={cn(field, className)}>
      {options.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{l}</option>; })}
    </select>
  );
}
export function Inp({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cn(field, className)} />;
}
export function Lbl({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid gap-1 text-xs font-medium text-muted-foreground">{label}{children}</label>;
}
const tones: Record<string, string> = {
  Active: "bg-success/15 text-success", Present: "bg-success/15 text-success", Approved: "bg-success/15 text-success", Eligible: "bg-success/15 text-success",
  Inactive: "bg-muted text-muted-foreground", Absent: "bg-destructive/15 text-destructive", Rejected: "bg-destructive/15 text-destructive", Unavailable: "bg-destructive/15 text-destructive", Expired: "bg-destructive/15 text-destructive",
  "Half Day": "bg-warning/20 text-foreground", Pending: "bg-warning/20 text-foreground", Expiring: "bg-warning/20 text-foreground",
  Leave: "bg-accent/15 text-accent", "Not Connected": "bg-muted text-muted-foreground", Disabled: "bg-muted text-muted-foreground", "Not Tested": "bg-muted text-muted-foreground", Error: "bg-destructive/15 text-destructive", Simulated: "bg-accent/15 text-accent",
};
export function Tag({ children }: { children: string }) {
  return <span className={cn("inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", tones[children] ?? "bg-secondary text-secondary-foreground")}>{children}</span>;
}
export function Notice({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-2.5 text-sm">{children}</div>;
}
