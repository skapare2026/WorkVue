import { useCallback, useEffect, useState } from "react";
import { Loader2, MapPin, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tag } from "@/components/kit";
import { NativeNotifications } from "@/components/native-notifications";
import { connectNativeGps, getNativeGpsHealth, hasNativeGps, nativeGpsAvailability, type NativeHealth } from "@/lib/native-gps";

/** Local device facts only; server connectivity and active tracking are reported separately. */
export function NativeGpsAvailability() {
  const [native, setNative] = useState(false);
  const [health, setHealth] = useState<NativeHealth | null>(null);
  const [browserLocation, setBrowserLocation] = useState(false);
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    const available = hasNativeGps(); setNative(available);
    setBrowserLocation("geolocation" in navigator);
    if (available) setHealth(await getNativeGpsHealth());
  }, []);
  useEffect(() => { void refresh().catch(() => setHealth(null)); }, [refresh]);
  const availability = native ? nativeGpsAvailability(health) : null;
  const label = native ? availability?.label ?? "Checking GPS…" : browserLocation ? "Browser location available" : "Location unavailable";
  const detail = native ? availability?.detail ?? "Reading this device's GPS hardware and settings." : "This is not a native GPS connection. Attendance uses the browser's location permission and the server's geo-fence checks.";
  return <div className="space-y-3 text-sm">
    <div className="flex flex-wrap items-center gap-2"><MapPin className="size-4 text-accent" /><Tag>{label}</Tag><Button size="icon" variant="ghost" aria-label="Refresh GPS capability" onClick={() => void refresh()}><RefreshCw className="size-4" /></Button></div>
    <p className="text-xs leading-5 text-muted-foreground">{detail}</p>
    {native && <Button size="sm" variant="outline" disabled={busy || availability?.usable === false} onClick={async () => {
      setBusy(true);
      try { await connectNativeGps(true); await refresh(); toast.success("Device GPS and permission status updated"); }
      catch (error) { toast.error(error instanceof Error ? error.message : "GPS verification failed"); }
      finally { setBusy(false); }
    }}>{busy ? <Loader2 className="size-4 animate-spin" /> : <MapPin className="size-4" />}Verify GPS & permissions</Button>}
    <NativeNotifications />
  </div>;
}
