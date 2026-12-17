import { Capacitor } from "@capacitor/core";

/** Public web origin used for links that must open in a real browser. */
export const DEFAULT_PUBLIC_APP_ORIGIN = "https://coachcompass.engineware.ai";

/** Custom URL scheme registered by the iOS build (CFBundleURLSchemes). */
export const NATIVE_AUTH_CALLBACK = "ai.coachcompass.app://auth/callback";

/** https page that forwards an OAuth result to NATIVE_AUTH_CALLBACK (public/native-auth-callback.html). */
export const NATIVE_AUTH_BRIDGE = "https://coachcompass.engineware.ai/native-auth-callback.html";

function configuredNativeOrigin(): string {
  const raw = (import.meta.env?.VITE_PUBLIC_APP_ORIGIN as string | undefined)?.trim();
  return (raw || DEFAULT_PUBLIC_APP_ORIGIN).replace(/\/+$/, "");
}

/**
 * Origin to use when building user-facing links and auth redirects
 * (email confirmation, password reset, invites, share links).
 * Inside the Capacitor app window.location.origin is https://localhost, which
 * is unreachable from an email client, so use the public site there.
 */
export function publicOrigin(): string {
  if (Capacitor.isNativePlatform()) return configuredNativeOrigin();
  return window.location.origin;
}

/**
 * Origin for links a coach copies and sends to other people (team join link, invite sign-up link). Always the
 * public site: a link to localhost or a dev machine is useless to the person who receives it.
 */
export function shareOrigin(): string {
  const origin = publicOrigin();
  try {
    const host = new URL(origin).hostname;
    if (host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host.endsWith(".localhost")) {
      return DEFAULT_PUBLIC_APP_ORIGIN;
    }
  } catch { /* fall through to the origin itself */ }
  return origin;
}
