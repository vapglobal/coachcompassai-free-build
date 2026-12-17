import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Gavel } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useIsMobile } from '@/hooks/use-mobile';
import { useLeagueRules, useTeamLeague } from '@/hooks/useLeagues';
import { pickReminders, type ReminderContext } from '@/lib/leagues/reminders';
import { tagLabel } from '@/lib/leagues/tags';
import { cn } from '@/lib/utils';

const KEY = 'coachcompass:rule-reminders-collapsed';

function readCollapsed(): boolean | null {
  try {
    const v = localStorage.getItem(KEY);
    return v == null ? null : v === '1';
  } catch {
    return null;
  }
}

export interface RuleRemindersProps {
  context: ReminderContext;
  className?: string;
  /** show a one-line "choose your league" link when the team has none */
  prompt?: boolean;
}

export default function RuleRemindersInner({ context, className, prompt = true }: RuleRemindersProps) {
  const isMobile = useIsMobile();
  const { team, league, season } = useTeamLeague();
  const { data } = useLeagueRules(league?.rule_count ? league.slug : null);
  const [stored, setStored] = useState<boolean | null>(() => readCollapsed());

  const scoped = useMemo(() => {
    const all = data?.units ?? [];
    if (!season) return all;
    const inSeason = all.filter((u) => u.season === season);
    return inSeason.length > 0 ? inSeason : all;
  }, [data, season]);
  const reminders = useMemo(
    () => pickReminders(scoped, { ...context, grade: context.grade ?? team?.grade_level ?? null }),
    [scoped, context, team?.grade_level],
  );

  useEffect(() => {
    if (stored == null) return;
    try { localStorage.setItem(KEY, stored ? '1' : '0'); } catch { /* not persisted */ }
  }, [stored]);

  if (!league) {
    if (!prompt || !team) return null;
    return (
      <p className={cn('text-xs text-muted-foreground', className)} data-testid="rule-reminders-prompt">
        <Link to="/settings?tab=teams" className="inline-flex min-h-[44px] items-center text-primary underline-offset-2 hover:underline">
          Choose your league to see its rules here
        </Link>
      </p>
    );
  }
  if (reminders.length === 0) return null;

  const collapsed = stored ?? isMobile;

  return (
    <Collapsible open={!collapsed} onOpenChange={(o) => setStored(!o)} className={cn('rounded-md border border-l-4 border-l-amber-500 bg-card text-sm text-card-foreground', className)} data-testid="rule-reminders">
      <CollapsibleTrigger className="flex min-h-[44px] w-full items-center gap-2 px-3 text-left font-medium" aria-label={`League rule reminders, ${reminders.length}`}>
        <Gavel className="h-4 w-4 shrink-0 text-amber-600" aria-hidden />
        <span className="min-w-0 flex-1 truncate">League rules: {league.name} ({reminders.length})</span>
        <ChevronDown className={cn('h-4 w-4 shrink-0 transition-transform', !collapsed && 'rotate-180')} />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="divide-y border-t">
          {reminders.map((r) => (
            <li key={`${r.tag}-${r.unit.id}`}>
              <Link
                to={`/rules?league=${league.slug}&rule=${r.unit.id}`}
                className="flex min-h-[44px] items-center gap-2 px-3 py-1.5 hover:bg-muted"
                title={r.line}
                data-testid="rule-reminder"
              >
                <span className="shrink-0 rounded-full border bg-muted px-2 py-0.5 text-[11px]">{tagLabel(r.tag)}</span>
                <span className="min-w-0 flex-1 truncate">{r.line}</span>
                {r.applies && <span className="shrink-0 rounded bg-destructive px-1.5 py-0.5 text-[11px] font-semibold text-destructive-foreground">Applies now</span>}
              </Link>
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}
