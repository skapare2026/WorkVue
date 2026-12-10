import { useQuery } from "@tanstack/react-query";
import { useHydrated } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { classifyHost, type HostKind, type WorkspaceResolution } from "@/lib/tenant-host";

export type HostTenant = WorkspaceResolution;

/** Store only an aggregated hostname/reason diagnostic — never URLs, credentials or invitation tokens. */
export async function logWorkspaceResolutionFailure(host: string, reason: string, companyId?: string | null) {
  try {
    await supabase.rpc("record_workspace_resolution_failure", { _host: host, _reason: reason, ...(companyId ? { _company: companyId } : {}), _error: "" });
  } catch {
    // Resolution must remain fail-closed even when diagnostic logging is unavailable.
  }
}

/** Hostname → organization, resolved against the verified domain registry. Branding only — never authorization. */
export function useHostTenant() {
  const hydrated = useHydrated();
  const kind: HostKind = hydrated ? classifyHost(window.location.hostname) : { kind: "main" };
  const host = kind.kind === "tenant" ? kind.host : null;
  const q = useQuery({ queryKey: ["host-tenant", host], enabled: !!host, staleTime: 60_000, retry: 1, queryFn: async () => {
    try {
      const { data, error } = await supabase.rpc("resolve_tenant_host", { _host: host! });
      if (error) throw error;
      return data as unknown as HostTenant;
    } catch (error) {
      void logWorkspaceResolutionFailure(host!, "lookup_error");
      throw error;
    }
  } });
  return { hydrated, kind, tenant: q.data ?? null, loading: !!host && q.isLoading, error: q.error, retry: q.refetch };
}
