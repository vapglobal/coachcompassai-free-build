import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { isIosApp } from "@/lib/iap";
import { fetchEntitlement, openBillingPortal, statusLine, type Entitlement } from "@/lib/billing";

/**
 * /billing, /billing/success, /billing/cancel - where a member sees their plan, when the trial ends and when the
 * first charge happens, and cancels online. Stripe returns web subscribers to /billing/success.
 */
export default function Billing() {
  const { user } = useAuth();
  return <MemberBilling key={user?.id ?? "signed-out"} />;
}

function MemberBilling() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [ent, setEnt] = useState<Entitlement | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const memberId = user?.id;
  const justStarted = pathname.endsWith("/success");
  const declined = pathname.endsWith("/cancel");
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  useEffect(() => {
    if (!memberId) return;
    const ctl = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async (attempt: number) => {
      try {
        const e = await fetchEntitlement(memberId, ctl.signal);
        if (ctl.signal.aborted) return;
        setEnt(e);
        // the subscription webhook can land a moment after the redirect from checkout
        if (justStarted && e.phase === "no_subscription" && attempt < 5) timer = setTimeout(() => void load(attempt + 1), 2000);
      } catch {
        if (!ctl.signal.aborted) setError("Billing details are unavailable right now. Please try again shortly.");
      }
    };
    void load(0);
    return () => {
      ctl.abort();
      if (timer) clearTimeout(timer);
    };
  }, [memberId, justStarted]);

  const manage = async () => {
    if (!memberId) return;
    setBusy(true);
    setError("");
    try {
      const url = await openBillingPortal(memberId);
      if (mounted.current) window.location.assign(url);
    } catch {
      if (!mounted.current) return;
      setError("Could not open the billing page. Please try again, or email support.");
      setBusy(false);
    }
  };

  const onApple = ent?.provider === "apple" || isIosApp();
  const support = ent?.cancel?.support_email || "support@engineware.ai";

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-2xl px-4 pb-16 pt-[max(1rem,env(safe-area-inset-top))]">
        <Link to="/" className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back
        </Link>
        <h1 className="mb-4 text-3xl font-black">Billing</h1>
        {justStarted && (
          <p role="status" className="mb-4 rounded-md border border-primary/40 bg-card p-3">
            {!user ? "Checkout returned. Sign in to check your subscription."
              : !ent ? "Checking your subscription with the payment service…"
                : ent.phase === "trialing" && ent.in_trial && ent.full_access ? "Your free trial is confirmed. Your current plan details appear below."
                  : ent.phase === "active" && ent.full_access ? "Your subscription is active. Your current plan details appear below."
                    : "Checkout returned. A new subscription has not been confirmed yet."}
          </p>
        )}
        {declined && <p className="mb-4 rounded-md border p-3">You left checkout. Sign in to check your current subscription status below.</p>}
        {!user ? (
          <p>
            <Link className="text-primary underline" to="/auth?next=%2Fbilling">
              Sign in
            </Link>{" "}
            to see your plan.
          </p>
        ) : !ent ? (
          <p className="text-muted-foreground" aria-busy={!error}>
            {error || "Loading your plan..."}
          </p>
        ) : (
          <div className="space-y-4">
            <p data-testid="billing-status" className="text-lg">
              {statusLine(ent)}
            </p>
            <div className="flex flex-wrap gap-3">
              {!ent.full_access && (
                <Button asChild className="min-h-11">
                  <Link to="/upgrade">Start free trial</Link>
                </Button>
              )}
              {ent.full_access && !onApple && (
                <Button className="min-h-11" onClick={manage} disabled={busy}>
                  Manage or cancel subscription
                </Button>
              )}
              {ent.full_access && onApple && ent.cancel.ios && (
                <Button asChild className="min-h-11">
                  <a href={ent.cancel.ios} target="_blank" rel="noopener noreferrer">
                    Manage in Apple ID settings <ExternalLink className="ml-2 h-4 w-4" aria-hidden />
                  </a>
                </Button>
              )}
              <Button asChild variant="outline" className="min-h-11">
                <Link to="/upgrade">Plans</Link>
              </Button>
            </div>
            {error && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
            <section className="space-y-2 text-sm text-muted-foreground">
              <h2 className="text-base font-bold text-foreground">How cancelling works</h2>
              <p>
                {onApple
                  ? "On your iPhone open Settings, tap your name, then Subscriptions, and choose CoachCompass. Cancel at least 24 hours before the trial ends to avoid the first charge."
                  : "Choose Manage or cancel subscription above and follow the steps. Cancel before the trial ends and you pay nothing."}
              </p>
              <p>
                Need a hand? Email{" "}
                <a className="text-primary underline" href={`mailto:${support}`}>
                  {support}
                </a>
                . See the{" "}
                <Link className="text-primary underline" to="/terms">
                  Terms
                </Link>{" "}
                and the{" "}
                <Link className="text-primary underline" to="/docs">
                  Help Center
                </Link>
                .
              </p>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
