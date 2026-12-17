import { Capacitor } from "@capacitor/core";
import { publicOrigin } from "@/lib/publicOrigin";
import { paymentAuthHeaders } from "@/lib/paymentAuth";
import { restoreNativePurchases, type NativePurchaseReconciler } from "../../native/apple-platforms-kit/web/ewNativePurchases";

/**
 * Apple In-App Purchase wiring for the universal EngineWare purchase screen.
 *
 * The purchase UI is the shared <ew-pricing tenant="coachcompass"> web component served by the
 * EngineWare platform API (the shared EngineWare pricing component). Inside the
 * iOS app it runs in "store" mode (StoreKit 2 via @capgo/native-purchases); on the web it runs
 * the Stripe checkout. App Review Guideline 3.1.1: no Stripe is ever shown on iOS.
 *
 * The platform API is reached through this site's /api proxy (api/proxy.js), so the base is the
 * public origin (https://coachcompass.engineware.ai inside the app) + /api/v1/payments.
 * Override with VITE_PAYMENTS_API_BASE for a staging API.
 */
export const PAYMENTS_TENANT = "coachcompass";

export function paymentsApiBase(): string {
  const raw = (import.meta.env?.VITE_PAYMENTS_API_BASE as string | undefined)?.trim();
  return (raw || `${publicOrigin()}/api/v1/payments`).replace(/\/+$/, "");
}

/** Per-build cache key: the bundle file hash. The CDN caches the script for hours, so a
    fixed URL kept serving a broken copy after the proxy fix (2026-11-02). */
const BUILD_TAG = import.meta.url.match(/-([A-Za-z0-9_-]{6,})\.js(?:$|\?)/)?.[1] ?? "dev";

export function pricingScriptUrl(): string {
  return `${paymentsApiBase()}/assets/ew-pricing.js?v=${BUILD_TAG}`;
}

export function isIosApp(): boolean {
  return Capacitor.getPlatform() === "ios";
}

/** `?demo_store=ios` renders the store paywall with mocked StoreKit prices (screenshots, no device). */
export function demoStoreFromSearch(search: string): "ios" | null {
  return new URLSearchParams(search).get("demo_store") === "ios" ? "ios" : null;
}

/**
 * Mock trial terms for the demo store screen only. Real terms come from the platform's /plans route (the engine's
 * config/payments/trial.json); this mirrors their shape so screenshots show the free-trial wording.
 */
function demoTrial(price: string) {
  const lines = [
    "Start your 14-day free trial, with every feature included.",
    `Your Apple ID account is not charged today. After the trial it is charged ${price}, and then every month until you cancel. Cancel at least 24 hours before the trial ends.`,
    "Cancel any time in Settings > your name > Subscriptions.",
  ];
  return { ios: { headline: `14-day free trial, then ${price}`, trial_days: 14, lines, text: lines.join(" "), consent_required: false } };
}

/** Plans and brand shown in demo mode. Product ids equal the Stripe lookup keys and the App Store Connect ids. */
export function demoPricingJson(origin: string): string {
  return JSON.stringify({
    tenant: PAYMENTS_TENANT,
    label: "CoachCompass",
    plans: {
      coach: { label: "Coach", interval: "month", unit_amount: 1999, currency: "usd", lookup_key: "coachcompass_coach_monthly", trial: demoTrial("$19.99/month") },
    },
    brand: {
      name: "CoachCompass",
      brand_color: "#151C3D",
      accent_color: "#0D8FFF",
      logo_path: `${origin}/brand/icon-512.png`,
      terms_url: "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/",
      terms_label: "Terms of Use (Apple standard EULA)",
      privacy_url: "https://coachcompass.engineware.ai/privacy",
    },
  });
}

let scriptPromise: Promise<void> | null = null;

/** Load the shared component once; resolves when <ew-pricing> is defined. */
export function loadPricingComponent(): Promise<void> {
  if (typeof customElements !== "undefined" && customElements.get("ew-pricing")) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  if (isIosApp()) {
    scriptPromise = import("@/generated/ew-pricing.js").then(() => {
      if (!customElements.get("ew-pricing")) throw new Error("pricing component did not register");
    }).catch((error) => { scriptPromise = null; throw error; });
    return scriptPromise;
  }
  scriptPromise = new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = pricingScriptUrl();
    s.async = true;
    s.onload = () => {
      if (customElements.get("ew-pricing")) resolve();
      else { scriptPromise = null; s.remove(); reject(new Error("pricing component did not register")); }
    };
    s.onerror = () => {
      scriptPromise = null;
      s.remove();
      reject(new Error("pricing component failed to load"));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

export type RestoreOutcome = "restored" | "inactive" | "none";

/**
 * Restore Purchases for screens outside <ew-pricing>: the same steps as its Restore button. Asks StoreKit for this
 * Apple ID's purchases and has the platform verify the signed transactions against the member. Runs only on a tap.
 */
export async function restorePurchases(memberId: string, loadKit: () => Promise<unknown | null> = loadStoreKit,
  loadReconciler: () => Promise<NativePurchaseReconciler> = async () => {
    await loadPricingComponent();
    return document.createElement("ew-pricing") as HTMLElement & NativePurchaseReconciler;
  }): Promise<RestoreOutcome> {
  const result = await restoreNativePurchases({ memberId, tenant: PAYMENTS_TENANT, apiBase: paymentsApiBase(),
    getAuthHeaders: () => paymentAuthHeaders(memberId, true), loadKit, loadReconciler });
  return !result.count ? "none" : result.active ? "restored" : "inactive";
}

/** The StoreKit 2 plugin, only on the native iOS app (web build keeps it out of the way). */
export async function loadStoreKit(): Promise<unknown | null> {
  if (!isIosApp()) return null;
  const { NativePurchases } = await import("@capgo/native-purchases");
  await NativePurchases.configure({ autoFinishTransactions: false });
  return NativePurchases;
}
