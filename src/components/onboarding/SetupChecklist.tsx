import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Clock, Trophy, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useCurrentTeam } from '@/hooks/useTeams';
import { isDemoMode } from '@/lib/demoTeam';
import { cn } from '@/lib/utils';
import {
  dismissSetup, getSetupState, isSetupHidden, SETUP_TARGET_SECONDS, snoozeSetup, type SetupState,
} from '@/lib/setupChecklist';
import { QuickAddPlayers } from './QuickAddPlayers';

/** Whether the setup checklist is on screen for this coach and team (Dashboard holds other prompts back while it is). */
export function useSetupChecklist(playerCount: number) {
  const { isHeadCoach } = useAuth();
  const { currentTeam } = useCurrentTeam();
  const teamId = currentTeam?.id;
  const [state, setState] = useState<SetupState>(() => getSetupState(teamId));

  useEffect(() => {
    setState(getSetupState(teamId));
    const onChange = () => setState(getSetupState(teamId));
    window.addEventListener('coachcompass:setup', onChange);
    return () => window.removeEventListener('coachcompass:setup', onChange);
  }, [teamId]);

  const complete = playerCount > 0 && Boolean(state.gameDayOpened);
  const visible = Boolean(isHeadCoach && teamId && !isDemoMode() && !isSetupHidden(state));
  return { teamId, state, complete, visible, teamName: currentTeam?.name ?? 'your team' };
}

type Props = { playerCount: number; takenNumbers: number[] };

/** Three steps on the dashboard: team, players, Game Day. Snoozable; closes for good once done. */
export function SetupChecklist({ playerCount, takenNumbers }: Props) {
  const { teamId, state, complete, visible, teamName } = useSetupChecklist(playerCount);
  if (!visible || !teamId) return null;

  const steps = [
    { label: 'Create or join a team', done: true, detail: teamName },
    { label: 'Add your players', done: playerCount > 0, detail: playerCount > 0 ? `${playerCount} on the roster${playerCount < 6 ? ' · add 6 or more for full game lineups' : ''}` : 'Type names, one per line' },
    { label: 'Open Game Day', done: Boolean(state.gameDayOpened), detail: 'Fair lineups for both halves in one tap' },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <section
      aria-labelledby="setup-heading"
      data-testid="setup-checklist"
      className="rounded-xl border border-primary/40 bg-primary/5 p-4 shadow-[var(--shadow-control)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase text-primary">{complete ? 'All set' : `Get ready · ${doneCount} of ${steps.length} done`}</p>
          <h2 id="setup-heading" className="text-lg font-black leading-tight">
            {complete ? 'Your team is ready for game day' : 'Set up your team in about a minute'}
          </h2>
          {complete && state.seconds && (
            <p className="text-sm text-muted-foreground" data-testid="setup-seconds">
              Team set up in {state.seconds} second{state.seconds === 1 ? '' : 's'}{state.seconds <= SETUP_TARGET_SECONDS ? '.' : ` (goal: ${SETUP_TARGET_SECONDS}).`}
            </p>
          )}
        </div>
        {complete ? (
          <Button variant="ghost" size="sm" className="min-h-11" onClick={() => dismissSetup(teamId)}>
            <X className="mr-1 h-4 w-4" aria-hidden /> Close
          </Button>
        ) : (
          <Button variant="ghost" size="sm" className="min-h-11" onClick={() => snoozeSetup(teamId)}>
            <Clock className="mr-1 h-4 w-4" aria-hidden /> Remind me tomorrow
          </Button>
        )}
      </div>

      <ol className="mt-3 space-y-2">
        {steps.map((step, i) => (
          <li key={step.label} className="flex items-start gap-3">
            <span
              className={cn(
                'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold',
                step.done ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground',
              )}
              aria-hidden
            >
              {step.done ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cn('font-semibold leading-tight', step.done && 'text-muted-foreground line-through decoration-primary/60')}>
                {step.label}
                <span className="sr-only">{step.done ? ' (done)' : ' (to do)'}</span>
              </p>
              <p className="text-sm text-muted-foreground">{step.detail}</p>
              {i === 1 && !step.done && (
                <div className="mt-2"><QuickAddPlayers takenNumbers={takenNumbers} /></div>
              )}
              {i === 2 && !step.done && playerCount > 0 && (
                <Button asChild className="mt-2 min-h-11 gap-2">
                  <Link to="/gameday"><Trophy className="h-4 w-4" aria-hidden /> Open Game Day <ArrowRight className="h-4 w-4" aria-hidden /></Link>
                </Button>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default SetupChecklist;
