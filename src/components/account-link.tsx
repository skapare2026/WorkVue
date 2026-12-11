import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Panel, Sel } from "@/components/kit";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/hooks/use-my-roles";

/** HR-only: link a sign-in account to this employee so they can check themselves in. */
export function AccountLink({ employeeId }: { employeeId: string }) {
  const me = useMyRoles(); const qc = useQueryClient();
  const q = useQuery({ queryKey: ["company-accounts"], enabled: me.isHR, queryFn: async () => { const { data, error } = await supabase.rpc("company_accounts"); if (error) throw error; return data ?? []; } });
  const [pick, setPick] = useState("");
  if (!me.isHR) return null;
  if (q.isLoading) return <Panel title="Sign-in account"><p className="text-sm text-muted-foreground">Checking account link…</p></Panel>;
  if (q.isError) return <Panel title="Sign-in account"><p className="text-sm text-destructive">Account links could not be loaded. This does not confirm that the employee is unlinked.</p><Button className="mt-3" size="sm" variant="outline" onClick={() => void q.refetch()}>Retry</Button></Panel>;
  const accounts = q.data ?? [];
  const linked = accounts.find((a) => a.employee_id === employeeId);
  const free = accounts.filter((a) => !a.employee_id);
  const save = async (userId: string | null) => {
    const { error } = await supabase.rpc("link_employee_account", { _employee_id: employeeId, _user_id: userId as string });
    if (error) { toast.error(error.message); return; }
    toast.success(userId ? "Account linked — they can now check themselves in" : "Account unlinked");
    setPick(""); qc.invalidateQueries({ queryKey: ["company-accounts"] }); qc.invalidateQueries({ queryKey: ["my-roles"] });
  };
  return (
    <Panel title="Sign-in account">
      {linked ? (
        <div className="space-y-2 text-sm"><p>Linked to <b>{linked.email}</b></p><Button size="sm" variant="outline" onClick={() => save(null)}>Unlink</Button></div>
      ) : (
        <div className="space-y-2 text-sm">
          <p className="text-muted-foreground">Not linked. Link an account so this employee can check in and raise regularizations themselves.</p>
          {free.length ? <>
            <Sel aria-label="Account" value={pick} onChange={(e) => setPick(e.target.value)} options={[["", "Choose an account…"], ...free.map((a) => [a.user_id, a.email] as [string, string])]} />
            <Button size="sm" disabled={!pick} onClick={() => save(pick)}>Link account</Button>
          </> : <p className="text-xs text-muted-foreground">No unlinked member accounts. Use Employees → ESS Access Management to create a secure activation invitation.</p>}
        </div>
      )}
    </Panel>
  );
}
