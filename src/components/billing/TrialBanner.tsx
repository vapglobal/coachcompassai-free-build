import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { isDemoMode } from "@/lib/demoTeam";
import { useBannerSnooze } from "@/hooks/useBannerSnooze";
import { BannerControls } from "@/components/ui/banner-controls";
import { daysUntil, fetchEntitlement, longDate, type Entitlement } from "@/lib/billing";

/**
 * In-app channel of the trial journey: a short banner on the dashboard while the member is in their free
 * trial, showing the latest tip from the engine's journey (day 0 welcome .. day 12 ending). Members with no
 * trial (and the demo team) see nothing.
 */
export function TrialBanner() {
  const { user } = useAuth();
  return <MemberTrialBanner key={user?.id ?? "signed-out"} />;
}

function MemberTrialBanner() {
  const { user } = useAuth();
  const [ent, setEnt] = useState<Entitlement | null>(null);
  const [hidden, setHidden] = useState<string | null>(null);
  const memberId = user?.id;

  useEffect(() => {
    if (!memberId || isDemoMode()) return;
    const ctl = new AbortController();
    fetchEntitlement(memberId, ctl.signal).then((value) => { if (!ctl.signal.aborted) setEnt(value); }).catch(() => { if (!ctl.signal.aborted) setEnt(null); });
    return () => ctl.abort();
  }, [memberId]);

  const tip = ent?.tips?.length ? ent.tips[ent.tips.length - 1] : null;
  const key = tip ? `coachcompass:trial-tip:${memberId}:${tip.id}` : "";
  const banner = useBannerSnooze(tip ? `trial-tip:${tip.id}` : "");
  useEffect(() => {
    try {
      setHidden(key && window.localStorage.getItem(key) === "dismissed" ? key : null);
    } catch {
      setHidden(null);
    }
  }, [key]);

  if (!ent || (ent.phase !== "trialing" && ent.phase !== "trial_canceled") || !tip || hidden === key || banner.hidden) return null;
  const left = daysUntil(ent.trial_ends_at);
  const dismiss = () => {
    try {
      window.localStorage.setItem(key, "dismissed");
    } catch {
      /* private mode: the tip simply comes back next visit */
    }
    setHidden(key);
    banner.dismiss();
  };

  return (
    <section aria-label="Free trial" data-testid="trial-banner" className="rounded-lg border border-primary/30 bg-card p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-xs font-bold uppercase text-primary">
            Free trial{left !== null ? ` · ${left} day${left === 1 ? "" : "s"} left` : ""}
            {ent.converts_at ? ` · charged ${longDate(ent.converts_at)}` : ""}
          </p>
          <p className="font-semibold">{tip.title}</p>
          <p className="text-sm text-muted-foreground">{tip.body}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            {tip.cta && (
              <Button asChild size="sm" className="min-h-11">
                <Link to={tip.cta.path}>
                  {tip.cta.label} <ArrowRight className="ml-1 h-4 w-4" aria-hidden />
                </Link>
              </Button>
            )}
            <Button asChild size="sm" variant="outline" className="min-h-11">
              <Link to="/billing">Billing &amp; cancel</Link>
            </Button>
          </div>
        </div>
        <BannerControls label="trial tip" onSnooze={banner.snooze} onDismiss={dismiss} />
      </div>
    </section>
  );
}
