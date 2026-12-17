import { Capacitor } from "@capacitor/core";

/**
 * Google Analytics 4 event emitter (gtag / dataLayer).
 *
 * OFF until a GA4 measurement ID is set: with no VITE_GA4_MEASUREMENT_ID in the build, nothing loads from Google
 * and every function here does nothing. It is also off inside the iPhone app, so the App Store privacy answers
 * do not change. To turn it on, set VITE_GA4_MEASUREMENT_ID="G-XXXXXXXXXX" in the Vercel project and redeploy.
 *
 * What is sent: the event name, the share tracking fields (source, medium, campaign, content, ref code) and a
 * page address with private parts removed (team codes, player ids, tokens and every query value except utm_*).
 * Never sent: names, emails, account ids, team names or join codes. Ad signals and ad personalisation are off.
 * Owner steps: docs/implementations/INVITE_SHARE_QR_AND_SOCIAL_LINKS_2026-11-11.md
 */

type Gtag = (...args: unknown[]) => void;
type AnalyticsWindow = Window & { dataLayer?: unknown[]; gtag?: Gtag };
export type EventParams = Record<string, string | number | boolean | undefined>;

const GA4_ID_RE = /^G-[A-Z0-9]{6,14}$/;
let activeId: string | null = null;

/** The configured measurement ID, or null when it is missing or not shaped like one. */
export function ga4MeasurementId(raw: string | undefined = import.meta.env?.VITE_GA4_MEASUREMENT_ID as string | undefined): string | null {
  const id = (raw ?? "").trim();
  return GA4_ID_RE.test(id) ? id : null;
}

export function analyticsActive(): boolean {
  return activeId !== null;
}

/** Replaces the parts of a path that identify a team, a player or a one-time link. */
export function redactPath(pathname: string): string {
  return pathname
    .replace(/^\/m\/private(?:\/.*)?$/, "/media/private/:share")
    .replace(/^\/media\/private(?:\/.*)?$/, "/media/private/:share")
    .replace(/^\/private\/[^/]+\/[^/]+\/[^/]+\/media(?:\/.*)?$/, "/media/private/:share")
    .replace(/^\/join\/[^/]+/, "/join/:code")
    .replace(/^\/player\/[^/]+/, "/player/:id")
    .replace(/^\/snacks\/[^/]+/, "/snacks/:token")
    .replace(/^\/unsubscribe\/[^/]+/, "/unsubscribe/:token");
}

/** Page address that is safe to send: redacted path, and only the utm_* query values. */
export function safePageLocation(origin: string, pathname: string, search: string): string {
  const incoming = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const kept = new URLSearchParams();
  incoming.forEach((value, key) => {
    if (/^utm_(source|medium|campaign|content)$/.test(key) && /^[A-Za-z0-9_.-]{1,40}$/.test(value)) kept.set(key, value);
  });
  const query = kept.toString();
  return `${origin}${redactPath(pathname)}${query ? `?${query}` : ""}`;
}

/**
 * Loads Google's tag once. Does nothing without a valid measurement ID, inside the iPhone app, or outside a
 * browser. Returns whether analytics is now on.
 */
export function initAnalytics(id: string | null = ga4MeasurementId()): boolean {
  if (activeId) return true;
  if (!id || typeof window === "undefined" || typeof document === "undefined") return false;
  if (Capacitor.isNativePlatform()) return false;
  const w = window as AnalyticsWindow;
  w.dataLayer = w.dataLayer ?? [];
  // Google's tag reads the `arguments` object itself, not an array, so this must stay a plain function.
  w.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer!.push(arguments);
  };
  w.gtag("js", new Date());
  w.gtag("config", id, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
  activeId = id;
  return true;
}

/** Sends one event. Returns false (and does nothing) while analytics is off. Empty values are dropped. */
export function trackEvent(name: string, params: EventParams = {}): boolean {
  if (!activeId || typeof window === "undefined") return false;
  const gtag = (window as AnalyticsWindow).gtag;
  if (!gtag) return false;
  const sent: EventParams = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") sent[key] = value;
  }
  gtag("event", name, sent);
  return true;
}

/** One page view per screen, with the private parts of the address removed. */
export function trackPageView(pathname: string, search: string): boolean {
  if (typeof window === "undefined") return false;
  return trackEvent("page_view", {
    page_location: safePageLocation(window.location.origin, pathname, search),
    page_path: redactPath(pathname),
  });
}

/** Tests only: forget that the tag was loaded. */
export function resetAnalyticsForTests(): void {
  activeId = null;
  if (typeof window !== "undefined") {
    delete (window as AnalyticsWindow).dataLayer;
    delete (window as AnalyticsWindow).gtag;
  }
}
