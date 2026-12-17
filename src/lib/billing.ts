import { PAYMENTS_TENANT, paymentsApiBase } from "@/lib/iap";
import { paymentAuthHeaders } from "@/lib/paymentAuth";

/**
 * Billing state for the signed-in member, from the EngineWare payments engine.
 * The free trial policy (card required, every feature, then the card is charged) lives in the engine's
 * config/payments/trial.json; nothing here hardcodes a trial length, a price or a date.
 */
export type TipCard = {
  id: string;
  title: string;
  body: string;
  cta: { label: string; path: string } | null;
  doc: string | null;
};

export type Entitlement = {
  level: "full" | "grace" | "read_only" | "none";
  phase: string;
  full_access: boolean;
  in_trial: boolean;
  trial_ends_at: string | null;
  converts_at: string | null;
  access_until: string | null;
  will_renew: boolean;
  provider?: string | null;
  plan?: string | null;
  tips: TipCard[];
  trial_day?: number;
  cancel: { web: string | null; ios: string | null; support_email: string | null };
};

export async function fetchEntitlement(memberId: string, signal?: AbortSignal): Promise<Entitlement> {
  const authorization = await paymentAuthHeaders(memberId);
  if (signal?.aborted) throw new DOMException("Request cancelled", "AbortError");
  const url = `${paymentsApiBase()}/${PAYMENTS_TENANT}/entitlement?client_reference_id=${encodeURIComponent(memberId)}`;
  const r = await fetch(url, { headers: { Accept: "application/json", ...authorization }, signal });
  if (!r.ok) throw new Error(`entitlement ${r.status}`);
  return (await r.json()) as Entitlement;
}

/** Stripe billing portal: where a web subscriber cancels, changes the card or downloads invoices. */
export async function openBillingPortal(memberId: string): Promise<string> {
  const authorization = await paymentAuthHeaders(memberId);
  const r = await fetch(`${paymentsApiBase()}/${PAYMENTS_TENANT}/portal`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", ...authorization },
    body: JSON.stringify({ client_reference_id: memberId, return_url: `${window.location.origin}/billing` }),
  });
  const j = (await r.json().catch(() => ({}))) as { url?: string; detail?: string };
  if (!r.ok || !j.url) throw new Error(j.detail || `portal ${r.status}`);
  return j.url;
}

export function daysUntil(iso: string | null | undefined, now = Date.now()): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : Math.max(0, Math.ceil((t - now) / 86_400_000));
}

export function longDate(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

/** One plain sentence about where the member stands. */
export function statusLine(e: Entitlement, now = Date.now()): string {
  const left = daysUntil(e.trial_ends_at, now);
  switch (e.phase) {
    case "trialing":
      return `Your free trial is running with every feature unlocked${left !== null ? `: ${left} day${left === 1 ? "" : "s"} left` : ""}. ${
        e.converts_at ? `Your card is charged on ${longDate(e.converts_at)} unless you cancel first.` : ""
      }`.trim();
    case "trial_canceled":
      return `You canceled during your trial, so you will not be charged. Every feature stays on until ${longDate(e.access_until)}.`;
    case "active":
      return `Your subscription is active${e.access_until ? ` and renews on ${longDate(e.access_until)}` : ""}.`;
    case "canceling":
      return `Your subscription is canceled. Every feature stays on until ${longDate(e.access_until)}.`;
    case "payment_failed":
      return `Your last payment did not go through. Every feature stays on until ${longDate(e.access_until)} while you update your payment method.`;
    case "no_subscription":
      return "You have not started a plan yet. Start a free trial to unlock every feature.";
    default:
      return "Your plan has ended. You can still view and export your data; choose a plan to add to it again.";
  }
}
