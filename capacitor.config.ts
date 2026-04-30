import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Capacitor config — wraps the Vite build output as a native iOS / Android app.
 *
 * Build + sync workflow:
 *   npm run build
 *   npx cap add ios     (first time only, on a Mac)
 *   npx cap add android (first time only)
 *   npx cap sync
 *   npx cap open ios    (opens Xcode)
 *   npx cap open android (opens Android Studio)
 *
 * In each native project, configure signing (Apple Developer / Google Play
 * Console) and archive / upload.  For dev-on-device, Capacitor will use a
 * local dev server via `server.url` below if you uncomment it.
 */
const config: CapacitorConfig = {
  appId: "org.weatherflare.app",
  appName: "WeatherFlare",
  webDir: "dist/public",
  bundledWebRuntime: false,
  backgroundColor: "#05426a",
  ios: {
    contentInset: "always",
    backgroundColor: "#05426a",
    scheme: "WeatherFlare",
    limitsNavigationsToAppBoundDomains: true,
  },
  android: {
    backgroundColor: "#05426a",
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: "#05426a",
      androidSplashResourceName: "splash",
      androidScaleType: "CENTER_CROP",
      showSpinner: false,
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#05426a",
      overlaysWebView: true,
    },
  },
  // Uncomment for live-reload onto your phone during development:
  // server: {
  //   url: "http://192.168.1.100:5000", // your laptop's LAN IP
  //   cleartext: true,
  // },
};

export default config;
