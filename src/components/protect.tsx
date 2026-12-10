import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useCompany } from "@/hooks/use-workspace";

export function useCompanySettings() {
  const co = useCompany().data;
  return useQuery({ queryKey: ["company-settings", co?.id], enabled: !!co, queryFn: async () => (await supabase.from("company_settings").select("*").eq("company_id", co!.id).maybeSingle()).data });
}

/**
 * Sensitive content wrapper: diagonal watermark with the viewer's email + time (when enabled for the company),
 * and, when screenshot protection is on, blur while the tab is hidden and hide from printing.
 * Browsers cannot block OS screenshots; true blocking needs the native Android app (FLAG_SECURE).
 */
export function Sensitive({ children }: { children: ReactNode }) {
  const s = useCompanySettings().data;
  const [who, setWho] = useState("");
  const [hidden, setHidden] = useState(false);
  useEffect(() => { void supabase.auth.getUser().then((r) => setWho(r.data.user?.email ?? "")); }, []);
  useEffect(() => {
    if (!s?.screenshot_protection) return;
    const on = () => setHidden(document.visibilityState !== "visible" || !document.hasFocus());
    const off = () => setHidden(false);
    window.addEventListener("blur", on); window.addEventListener("focus", off); document.addEventListener("visibilitychange", on);
    return () => { window.removeEventListener("blur", on); window.removeEventListener("focus", off); document.removeEventListener("visibilitychange", on); };
  }, [s?.screenshot_protection]);
  const mark = `${who} · ${new Date().toLocaleString("en-IN")} · Confidential`;
  return (
    <div className={`relative ${s?.screenshot_protection ? "print:hidden select-none" : ""}`}>
      <div className={hidden ? "blur-md" : ""}>{children}</div>
      {(s?.watermark_sensitive ?? true) && (
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -inset-1/2 flex rotate-[-24deg] flex-wrap content-start gap-x-16 gap-y-14 opacity-[0.08]">
            {Array.from({ length: 60 }).map((_, i) => <span key={i} className="whitespace-nowrap text-xs font-semibold text-foreground">{mark}</span>)}
          </div>
        </div>
      )}
    </div>
  );
}
