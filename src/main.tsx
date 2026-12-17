import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import "./index.css";
import { installAppRecovery, recoverFromStaleBuild } from "./lib/appRecovery";
import { initPushNotifications } from "./lib/pushNative";
import { installDemoWriteGuard } from "./lib/demoWriteGuard";

import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import { handleNativeAuthUrl, showNativeAuthFailure } from "./lib/nativeAuthDeepLink";
import { registerNativeAuthCallbacks } from "../native/apple-platforms-kit/web/ewNativeAuth";
import { canonicalRedirectUrl } from "./lib/canonicalHost";
import { pendingDestination } from "./lib/authDestination";
import { initTheme } from "./lib/theme";

const canonicalUrl = canonicalRedirectUrl(window.location);
if (canonicalUrl) window.location.replace(canonicalUrl);

initTheme();
installAppRecovery();
installDemoWriteGuard();
void initPushNotifications();

// Wire Capacitor deep-link handler for Google OAuth & custom scheme returns
// (ai.coachcompass.app://auth/callback). Handles implicit tokens and PKCE code.
if (Capacitor.isNativePlatform()) {
  void registerNativeAuthCallbacks(CapApp, async (url) => {
    const signedIn = await handleNativeAuthUrl(url);
    if (signedIn) window.location.replace(pendingDestination() ?? "/");
  }).catch(showNativeAuthFailure);
}

const rootEl = document.getElementById("root")!;

function renderFatal(message: string) {
  rootEl.innerHTML = `
    <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:system-ui,-apple-system,sans-serif;background:#11080d;color:#fafafa;text-align:center">
      <div style="max-width:420px">
        <div style="font-size:40px;margin-bottom:12px">&#9888;</div>
        <h1 style="font-size:20px;font-weight:700;margin:0 0 8px">Something went wrong</h1>
        <p style="opacity:.8;line-height:1.5;margin:0 0 16px">The app couldn't start. Please reload. If this keeps happening, contact support.</p>
        <p style="opacity:.5;font-size:12px;word-break:break-word">${message}</p>
        <button onclick="location.reload()" style="margin-top:16px;padding:10px 20px;border-radius:8px;border:0;background:#ff1491;color:#fff;font-weight:600;cursor:pointer">Reload</button>
      </div>
    </div>`;
}

try {
  createRoot(rootEl).render(
    <HelmetProvider>
      <App />
    </HelmetProvider>
  );
} catch (err) {
  console.error("App failed to mount:", err);
  const message = err instanceof Error ? err.message : String(err);
  // Try a one-shot self-heal (clear stale caches + service worker) before
  // showing the failure screen.
  void recoverFromStaleBuild(message).then((recovering) => {
    if (!recovering) renderFatal(message);
  });
}

window.addEventListener("error", (e) => {
  if (!rootEl.firstChild) {
    void recoverFromStaleBuild(e.message).then((recovering) => {
      if (!recovering) renderFatal(e.message);
    });
  }
});
