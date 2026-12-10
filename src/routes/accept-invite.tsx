import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { invitationError } from "@/lib/invitations";

export const Route = createFileRoute("/accept-invite")({
  validateSearch: z.object({ token: z.string().regex(/^[a-f0-9]{48}$/).optional() }),
  head: () => ({ meta: [{ title: "Join your company — WORKVUE" }, { name: "description", content: "Accept your WORKVUE company invitation." }, { property: "og:title", content: "Join your company on WORKVUE" }, { property: "og:description", content: "Accept your invitation." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: Accept,
});

function Accept() {
  const { token: fromUrl } = Route.useSearch(); const navigate = useNavigate();
  const [state, setState] = useState<"checking" | "signin" | "joining" | "error">("checking"); const [msg, setMsg] = useState("");
  useEffect(() => {
    const token = fromUrl ?? sessionStorage.getItem("skapare-invite");
    if (!token) { setState("error"); setMsg("This invitation link is incomplete."); return; }
    sessionStorage.setItem("skapare-invite", token);
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return setState("signin");
      setState("joining");
      const { error } = await supabase.rpc("accept_invitation", { _token: token });
      sessionStorage.removeItem("skapare-invite");
      if (error) { setState("error"); setMsg(invitationError(error)); return; }
      window.location.assign("/dashboard"); // full reload so roles/company caches start fresh
    });
  }, [fromUrl, navigate]);
  return (
    <main className="grid min-h-screen place-items-center bg-muted p-6">
      <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
        <h1 className="font-display text-2xl font-extrabold">Join your company</h1>
        {state === "checking" || state === "joining" ? <p className="mt-3 text-sm text-muted-foreground">{state === "joining" ? "Joining…" : "Checking your invitation…"}</p> : null}
        {state === "signin" && <><p className="mt-3 text-sm text-muted-foreground">Sign in, or create an account, using the email address the invitation was sent to.</p><Button asChild className="mt-5 w-full"><Link to="/auth">Continue to sign in</Link></Button></>}
        {state === "error" && <><p className="mt-3 text-sm text-destructive">{msg}</p><Button asChild variant="outline" className="mt-5"><Link to="/">Back to home</Link></Button></>}
      </div>
    </main>
  );
}
