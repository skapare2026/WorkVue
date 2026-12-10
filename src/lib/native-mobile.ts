import { Capacitor } from "@capacitor/core";
import { supabase } from "@/integrations/supabase/client";

export function nativeNotificationPath(value: unknown): string | null {
  return typeof value === "string" && ["/attendance", "/claims", "/leave", "/announcements", "/self-service"].includes(value) ? value : null;
}
/** User gesture only; photographs enter the existing private claim-bills upload flow. */
export async function takeReceipt(): Promise<File> {
  if (!Capacitor.isNativePlatform()) throw new Error("Use the bill upload picker in the browser");
  const { Camera, CameraResultType, CameraSource } = await import("@capacitor/camera");
  const photo = await Camera.getPhoto({ source: CameraSource.Camera, resultType: CameraResultType.Uri, quality: 80, width: 1800, correctOrientation: true, saveToGallery: false });
  if (!photo.webPath) throw new Error("No receipt photo returned");
  const response = await fetch(photo.webPath);
  if (!response.ok) throw new Error("Could not read the receipt photo");
  const blob = await response.blob();
  if (blob.size > 10 * 1024 * 1024) throw new Error("Receipt must be smaller than 10 MB");
  return new File([blob], `receipt-${Date.now()}.jpeg`, { type: "image/jpeg" });
}

export async function enableNativePush(): Promise<void> {
  if (!Capacitor.isNativePlatform()) throw new Error("Push registration is available in the WORKVUE phone app");
  // Android resource is intentionally absent until the owner's real Firebase project is configured.
  const { NativeSession } = await import("./native-backend");
  if (!(await NativeSession.notificationsConfigured()).configured) throw new Error("Notifications need the WORKVUE Firebase configuration in this app build. Contact your administrator.");
  const { PushNotifications } = await import("@capacitor/push-notifications");
  const permission = await PushNotifications.requestPermissions();
  if (permission.receive !== "granted") throw new Error("Notifications are disabled. Allow them for WORKVUE in your phone settings.");
  if (Capacitor.getPlatform() === "android") await PushNotifications.createChannel({ id: "workvue.updates", name: "Work updates", importance: 3, visibility: 0 });
  await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => { void clean(); reject(new Error("Notification setup timed out. Check Firebase configuration and your connection.")); }, 20000);
    const clean = async () => { window.clearTimeout(timer); await Promise.all([registered.then((x) => x.remove()), failed.then((x) => x.remove())]); };
    const registered = PushNotifications.addListener("registration", (token) => {
      void (async () => {
        try {
          const { data } = await supabase.auth.getSession();
          if (!data.session) throw new Error("Sign in before enabling notifications");
          const response = await fetch("/api/public/mobile/v1/push", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session.access_token}` }, body: JSON.stringify({ action: "register", token: token.value }) });
          const result = await response.json() as { error?: string };
          if (!response.ok) throw new Error(result.error ?? "Notification registration failed");
          await NativeSession.set({ key: "wv-push-token", value: token.value }); resolve();
        } catch (error) { reject(error); } finally { await clean(); }
      })();
    });
    const failed = PushNotifications.addListener("registrationError", () => { void clean(); reject(new Error("Firebase notifications are not configured for this app build.")); });
    void PushNotifications.register().catch((error: unknown) => { void clean(); reject(error); });
  });
}

/** Android and iPhone. No browser effects, no permission requests on launch. */
export async function startNativeMobile(navigate: (path: string) => void) {
  if (!Capacitor.isNativePlatform() || !["android", "ios"].includes(Capacitor.getPlatform())) return () => {};
  const [{ App }, { SplashScreen }, { PushNotifications }] = await Promise.all([import("@capacitor/app"), import("@capacitor/splash-screen"), import("@capacitor/push-notifications")]);
  await SplashScreen.hide();
  const resume = await App.addListener("appStateChange", ({ isActive }) => {
    if (isActive) void supabase.auth.getSession();
  });
  const tap = await PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
    const path = nativeNotificationPath((notification.data as Record<string, unknown> | undefined)?.['path']);
    if (path) navigate(path); // Protected pages still require the current verified membership.
  });
  const signOut = supabase.auth.onAuthStateChange((event) => {
    if (event !== "SIGNED_OUT") return;
    void (async () => {
      const { stopNativeGps } = await import("./native-gps"); await stopNativeGps();
      const { NativeSession } = await import("./native-backend");
      await NativeSession.remove({ key: "wv-push-token" });
      // Delete the FCM token so a later account cannot receive the previous employee's notifications.
      await PushNotifications.unregister().catch(() => {});
      await PushNotifications.removeAllDeliveredNotifications().catch(() => {});
    })();
  });
  return () => { void resume.remove(); void tap.remove(); signOut.data.subscription.unsubscribe(); };
}
