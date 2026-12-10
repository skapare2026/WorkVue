import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { BrandCrest } from "@/components/brand-crest";

export function AuthCard({ title, subtitle, children, wide }: { title: string; subtitle?: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className={`w-full ${wide ? "max-w-2xl" : "max-w-sm"} rounded-xl border bg-card p-8 shadow-sm`}>
        <Link to="/" className="mb-6 block text-center">
          <BrandCrest className="mx-auto mb-3 size-14" />
          <span className="font-display text-xl font-bold text-foreground">WORKVUE</span>
          <span className="mt-1 block text-xs text-muted-foreground">HRMS & Workforce Management</span>
        </Link>
        <h1 className="text-center font-display text-2xl font-bold text-foreground">{title}</h1>
        {subtitle && <p className="mt-1 text-center text-sm text-muted-foreground">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}
