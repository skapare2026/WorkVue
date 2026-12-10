import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const CLAIMS_KEY = ["claims"] as const;
export const CLAIM_CATEGORIES = ["Travel", "Fuel", "Local conveyance", "Food", "Tools & materials", "Lodging", "Mobile / internet", "Other"];

export async function sha256(file: File) {
  const buf = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function useClaims() {
  return useQuery({ queryKey: CLAIMS_KEY, queryFn: async () => {
    const [c, e, f] = await Promise.all([
      supabase.from("claims").select("*").order("created_at", { ascending: false }),
      supabase.from("claim_events").select("*").order("created_at"),
      supabase.from("claim_files").select("*"),
    ]);
    if (c.error) throw c.error;
    return { claims: c.data ?? [], events: e.data ?? [], files: f.data ?? [] };
  } });
}
export function useRefreshClaims() { const qc = useQueryClient(); return () => { qc.invalidateQueries({ queryKey: CLAIMS_KEY }); qc.invalidateQueries({ queryKey: ["cashbook"] }); qc.invalidateQueries({ queryKey: ["pending-counts"] }); }; }

export async function claimAction(id: string, action: "verify" | "approve" | "reject" | "resubmit" | "settle", comment = "", mode?: "cash_book" | "bank") {
  const { error } = await supabase.rpc("claim_action", { _claim: id, _action: action, _comment: comment, ...(mode ? { _mode: mode } : {}) });
  if (error) throw new Error(error.message);
}

export async function openBill(path: string) {
  // Download through the signed-in session (access re-checked on every open); no shareable link is issued.
  const { data, error } = await supabase.storage.from("claim-bills").download(path);
  if (error) throw error;
  const url = URL.createObjectURL(data);
  window.open(url, "_blank", "noopener");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
