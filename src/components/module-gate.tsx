import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompany } from "@/hooks/use-workspace";
import { PageHeader, Panel } from "@/components/kit";

/** Renders a module page only when the database confirms the company's plan includes it. */
export function ModuleGate({ module, children }: { module: string; children: ReactNode }) {
  const co = useCompany().data;
  const q = useQuery({ queryKey: ["entitled", co?.id, module], enabled: !!co?.id, queryFn: async () => {
    const { data, error } = await supabase.rpc("company_entitled", { _company: co!.id, _module: module });
    if (error) return false;
    return data === true;
  } });
  if (!co?.id || q.isLoading) return <div className="p-6 text-sm text-muted-foreground">Loading…</div>;
  if (!q.data) return <div className="space-y-4"><PageHeader title="Not included in your plan" /><Panel title="Module unavailable"><p className="text-sm text-muted-foreground">This feature is not part of your organization's current subscription. Contact your administrator to upgrade.</p></Panel></div>;
  return <>{children}</>;
}
