import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Bell, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { enableNativePush } from "@/lib/native-mobile";

export function NativeNotifications() {
  const [native, setNative] = useState(false); const [busy, setBusy] = useState(false);
  useEffect(() => setNative(Capacitor.isNativePlatform() && ["android", "ios"].includes(Capacitor.getPlatform())), []);
  if (!native) return null;
  return <div className="space-y-2 border-t pt-3"><Button variant="outline" disabled={busy} onClick={async () => {
    setBusy(true); try { await enableNativePush(); toast.success("Work notifications enabled"); } catch (e) { toast.error(e instanceof Error ? e.message : "Notifications unavailable"); } finally { setBusy(false); }
  }}>{busy ? <Loader2 className="animate-spin" /> : <Bell />}Enable work notifications</Button><p className="text-xs text-muted-foreground">Notifications follow your signed-in account. Your phone may show them on its lock screen.</p></div>;
}
