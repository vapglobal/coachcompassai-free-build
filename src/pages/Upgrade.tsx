import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { leaveDemo, SIGN_IN_PATH, SIGN_UP_PATH } from "@/lib/demoExit";
import { isDemoMode } from "@/lib/demoTeam";
import { paymentAuthHeaders } from "@/lib/paymentAuth";
import {
  PAYMENTS_TENANT,
  demoPricingJson,
  isIosApp,
  loadPricingComponent,
  loadStoreKit,
  paymentsApiBase,
} from "@/lib/iap";

/**
 * /upgrade - the universal EngineWare purchase screen for CoachCompass.
 * iOS app: Apple In-App Purchase (StoreKit 2). Web: Stripe checkout. Same component, same plans.
 * /upgrade?demo_store=ios renders the iOS store screen with mocked StoreKit prices (no device, no network).
 * Demo mode never mounts the purchase component: a demo sends nothing, so it must not reach a real checkout or StoreKit.
 */
export default function Upgrade() {
  const [params] = useSearchParams();
  const demo = params.get("demo_store") === "ios";
  const { user } = useAuth();
  const demoAccount = isDemoMode() && !demo;
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (demoAccount) return;
    let cancelled = false;
    (async () => {
      try {
        const [storeKit] = await Promise.all([demo ? null : loadStoreKit(), loadPricingComponent()]);
        if (cancelled || !host.current) return;
        const el = document.createElement("ew-pricing") as HTMLElement & { storeKit?: unknown; getAuthHeaders?: () => Promise<Record<string, string>> };
        el.setAttribute("tenant", PAYMENTS_TENANT);
        el.setAttribute("api-base", paymentsApiBase());
        el.setAttribute("highlight", "coach");
        if (!demo) {
          el.setAttribute("require-account", "");
          if (!user?.id) el.setAttribute("buy-disabled", "");
          el.getAuthHeaders = () => paymentAuthHeaders(user?.id ?? "", isIosApp());
        }
        if (user?.id) {
          el.setAttribute("client-ref", user.id);
          el.setAttribute("account-token", user.id); // Supabase user ids are UUIDs, valid as StoreKit appAccountToken
        }
        if (user?.email && !isIosApp()) el.setAttribute("email", user.email);
        if (demo) {
          el.setAttribute("demo-store", "ios");
          el.setAttribute("demo-json", demoPricingJson(window.location.origin));
        }
        if (storeKit) el.storeKit = storeKit;
        if (isIosApp() && !demo) el.setAttribute("store", "required");
        host.current.replaceChildren(el);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      host.current?.replaceChildren();
    };
  }, [demo, demoAccount, user?.id, user?.email]);

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-3xl px-4 pb-16 pt-[max(1rem,env(safe-area-inset-top))]">
        <Link
          to="/"
          className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back
        </Link>
        {demoAccount ? (
          <div data-testid="upgrade-demo" className="space-y-3">
            <h1 className="text-2xl font-bold">Plans</h1>
            <p className="text-muted-foreground">
              Nothing can be bought in demo mode, and no payment page opens from here. Create a free account or sign in to
              see plans and start your free trial.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button className="min-h-11" onClick={() => leaveDemo(SIGN_UP_PATH)}>Start free</Button>
              <Button variant="outline" className="min-h-11" onClick={() => leaveDemo(SIGN_IN_PATH)}>Sign in</Button>
            </div>
          </div>
        ) : failed ? (
          <p role="alert" className="text-muted-foreground">
            Plans are unavailable right now. Please try again shortly.
          </p>
        ) : (
          <div ref={host} data-testid="upgrade-host" aria-busy={!failed}>
            <p className="text-muted-foreground">Loading plans…</p>
          </div>
        )}
        {!user && !demo && !demoAccount && (
          <p className="mt-6 text-sm text-muted-foreground">
            <Link className="text-primary underline" to="/auth">
              Sign in
            </Link>{" "}
            first so your subscription is linked to your account.
          </p>
        )}
      </div>
    </main>
  );
}
