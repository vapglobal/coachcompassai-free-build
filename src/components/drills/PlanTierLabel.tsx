import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { PLAN_TIER_LABELS, type PlanTier } from '@/lib/drillCatalogTypes';
import { cn } from '@/lib/utils';

/**
 * Small "requires plan" tag that links to /upgrade. The app has no entitlement helper yet
 * (purchases are handled by the shared pricing component on /upgrade), so this only labels a
 * feature with the plan it belongs to and never blocks use.
 */
export function PlanTierLabel({ tier, className }: { tier: PlanTier; className?: string }) {
  if (tier === 'free') return null;
  return (
    <Link
      to="/upgrade"
      data-testid={`requires-plan-${tier}`}
      aria-label={`Part of the ${PLAN_TIER_LABELS[tier]}. See plans`}
      className={cn('inline-flex min-h-11 items-center text-xs font-medium text-primary', className)}
    >
      <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 hover:bg-primary/20">
        <Lock className="h-3 w-3" aria-hidden /> {PLAN_TIER_LABELS[tier]}
      </span>
    </Link>
  );
}
