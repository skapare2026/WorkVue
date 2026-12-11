import { supabase } from "@/integrations/supabase/client";
import { postAuthPath } from "@/lib/ess-access";

/** Resolves the existing verified account/membership; never creates a company or employee link. */
export async function finishPostSignIn(): Promise<"/accept-invite" | "/dashboard" | "/self-service"> {
  const { data: u, error: userError } = await supabase.auth.getUser();
  if (userError || !u.user) throw new Error("Your sign-in session could not be verified. Please sign in again.");
  const { data: access, error: accessError } = await supabase.rpc("my_ess_access");
  if (accessError) throw new Error("Your employee access could not be verified. Please try again.");
  const state = access && typeof access === "object" && "state" in access ? access["state"] : null;
  if (state === "deactivated") {
    await supabase.auth.signOut();
    throw new Error("Your ESS access has been deactivated. Contact your HR administrator.");
  }
  const { data: memberships, error } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id);
  if (error) throw new Error("Your organization membership could not be verified. Please try again.");
  return postAuthPath((memberships ?? []).map((m) => m.role), !!sessionStorage.getItem("skapare-invite"));
}
