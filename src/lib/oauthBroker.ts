/**
 * Lovable-managed OAuth broker routing (Google / Apple sign-in on the web).
 *
 * `@lovable.dev/cloud-auth-js` starts OAuth by navigating the browser to
 * `/~oauth/initiate` on the *current* origin. That path is served by Lovable's
 * hosting only (`*.lovable.app`, `*.lovableproject.com`). On the Vercel-served
 * custom domain (https://coachcompass.engineware.ai) the same path falls through
 * the SPA rewrite and renders the app's own 404 page, so "Continue with Google"
 * died on a "page not found" screen (owner report 2026-10-29).
 *
 * The broker itself accepts any redirect_uri the project allows, so on hosts
 * without a local broker we send the browser straight to the broker on the
 * Lovable origin. It 302s to https://oauth.lovable.app, runs Google, and returns
 * to `redirect_uri` on our domain, where supabase-js picks the session up from
 * the URL exactly as it does on lovable.app.
 */

export const DEFAULT_LOVABLE_APP_ORIGIN = "https://coachcompassai.lovable.app";
export const LOVABLE_OAUTH_BROKER_PATH = "/~oauth/initiate";

const LOCAL_BROKER_HOST_SUFFIXES = [".lovable.app", ".lovableproject.com", ".lovable.dev"];

export type BrokerProvider = "google" | "apple";

/** True when the page is served by Lovable hosting, where /~oauth/initiate exists. */
export function hasLocalLovableOauthBroker(hostname?: string): boolean {
  const host = (hostname ?? (typeof window !== "undefined" ? window.location.hostname : "")).toLowerCase();
  if (!host) return false;
  if (host === "lovable.app") return true;
  return LOCAL_BROKER_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

/** Origin that does have the broker: the project's lovable.app address (overridable per deploy). */
export function lovableAppOrigin(): string {
  const raw = (import.meta.env?.VITE_LOVABLE_APP_ORIGIN as string | undefined)?.trim();
  return (raw || DEFAULT_LOVABLE_APP_ORIGIN).replace(/\/+$/, "");
}

function randomState(): string {
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/** Same query the Lovable client builds, aimed at the origin that serves the broker. */
export function lovableOauthBrokerUrl(provider: BrokerProvider, redirectUri: string, state = randomState()): string {
  const params = new URLSearchParams({ provider, redirect_uri: redirectUri, state });
  return `${lovableAppOrigin()}${LOVABLE_OAUTH_BROKER_PATH}?${params.toString()}`;
}

/** Full-page redirect into the broker; the session returns to `redirectUri`. */
export function startLovableOAuthViaBroker(provider: BrokerProvider, redirectUri: string): void {
  window.location.assign(lovableOauthBrokerUrl(provider, redirectUri));
}
