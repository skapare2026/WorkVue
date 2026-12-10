/** Enforce only explicitly configured organization MFA; authorization remains with each caller. */
export async function assertMfaPolicy(db: {
  rpc: (name: "verified_admin_aal") => PromiseLike<{ data: boolean | null; error: { message: string } | null }>;
}) {
  const { data, error } = await db.rpc("verified_admin_aal");
  if (error) throw new Error("Could not check organization security policy");
  if (data !== true) throw new Error("Your organization requires authenticator verification");
}

export function needsMfaChallenge(required: boolean, level: string | null | undefined) {
  return required && level !== "aal2";
}