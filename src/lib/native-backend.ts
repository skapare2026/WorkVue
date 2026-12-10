import { Capacitor, registerPlugin } from "@capacitor/core";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../integrations/supabase/types";
// Relative import deliberately bypasses the exact Vite alias. Browser/SSR keep the generated client.
import { supabase as web } from "../integrations/supabase/client";

type SessionPlugin = {
  notificationsConfigured(): Promise<{ configured: boolean }>;
  get(options: { key: string }): Promise<{ value: string | null }>;
  set(options: { key: string; value: string }): Promise<void>;
  remove(options: { key: string }): Promise<void>;
};
export const NativeSession = registerPlugin<SessionPlugin>("WorkvueSession");
let native: ReturnType<typeof createClient<Database>> | undefined;
function client() {
  if (typeof window === "undefined" || !Capacitor.isNativePlatform() || !["android", "ios"].includes(Capacitor.getPlatform())) return web;
  if (!Capacitor.isPluginAvailable("WorkvueSession")) throw new Error("WORKVUE secure session plugin is unavailable. Update the mobile app.");
  if (!native) {
    const url = import.meta.env['VITE_SUPABASE_URL'];
    const key = import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'];
    if (!url || !key) throw new Error("WORKVUE connection is not configured");
    native = createClient<Database>(url, key, {
      auth: { storageKey: "wv-native-session", persistSession: true, autoRefreshToken: false,
        storage: {
          getItem: async (key) => (await NativeSession.get({ key })).value,
          setItem: async (key, value) => { await NativeSession.set({ key, value }); },
          removeItem: async (key) => { await NativeSession.remove({ key }); },
        },
      },
      global: { fetch: (input, init) => {
        const headers = new Headers(input instanceof Request ? input.headers : undefined);
        new Headers(init?.headers).forEach((value, name) => headers.set(name, value));
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      } },
    });
  }
  return native;
}
export const supabase = new Proxy({} as typeof web, {
  get(_, property) { const c = client(); const value = Reflect.get(c, property); return typeof value === "function" ? value.bind(c) : value; },
});
