import type { CapacitorConfig } from "@capacitor/cli";

// WORKVUE needs its hosted SSR/auth server; this is a remote Android shell, not a static export.
const config: CapacitorConfig = {
  appId: "com.skapare.workvue",
  appName: "WORKVUE",
  webDir: "native-shell",
  server: { url: "https://skapare.app/auth", cleartext: false, allowNavigation: ["skapare.app", "hr.skapare.app"], errorPath: "offline.html" },
  android: { allowMixedContent: false },
  ios: { contentInset: "automatic" },
  plugins: {
    SplashScreen: { launchShowDuration: 1500, launchAutoHide: true, showSpinner: false, backgroundColor: "#102D43" },
    PushNotifications: { presentationOptions: ["badge", "sound", "alert"] },
  },
};
export default config;