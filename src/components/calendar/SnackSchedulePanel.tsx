import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Apple, ChevronDown, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/contexts/AuthContext';
import { isDemoMode } from '@/lib/demoTeam';
import { CommsError, addSnack, commsQaActive, listSnacks, removeSnack } from '@/lib/commsApi';
import type { SeasonCalendarEvent } from '@/hooks/useSeasonCalendar';

const KEY = 'cc-snacks-open';
const label = (e: SeasonCalendarEvent) => {
  const d = new Date(`${e.event_date}T12:00:00`);
  const day = d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const what = e.event_type === 'game' ? 'Game' : e.event_type === 'practice' ? 'Practice' : e.event_type === 'tournament' ? 'Tournament' : 'Event';
  return `${what}, ${day}`;
};

/**
 * Snack schedule: every upcoming game and practice with who signed up. Any team member can take an open day;
 * coaches can remove a sign-up. Parents without the app sign up from the link in the team email. The platform
 * reminds the parent by push and email the day before.
 */
export function SnackSchedulePanel({ teamId, events }: { teamId: string | null; events: SeasonCalendarEvent[] }) {
  const { user, isCoach } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState<boolean>(() => { try { return localStorage.getItem(KEY) !== '0' && window.innerWidth >= 768; } catch { return false; } });
  const [name, setName] = useState('');
  const live = (!!teamId && !isDemoMode() && !!user) || commsQaActive();
  const { data, error } = useQuery({
    queryKey: ['snacks', teamId],
    enabled: open && live,
    queryFn: () => listSnacks(teamId ?? 'qa-team'),
  });
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = useMemo(() => events.filter((e) => !e.is_cancelled && e.event_date >= today && (e.event_type === 'game' || e.event_type === 'practice'))
    .sort((a, b) => a.event_date.localeCompare(b.event_date)).slice(0, 12), [events, today]);
  const byEvent = new Map((data?.signups ?? []).map((s) => [s.event_id, s]));

  const take = async (e: SeasonCalendarEvent) => {
    if (name.trim().length < 2) { toast.error('Add your name first.'); return; }
    try {
      const r = await addSnack({ team_id: teamId ?? 'qa-team', event_id: e.id, date: e.event_date, label: label(e), name: name.trim() });
      toast.success(r.message);
      await qc.invalidateQueries({ queryKey: ['snacks', teamId] });
    } catch (err) { toast.error(err instanceof CommsError ? err.message : 'Could not sign up.'); }
  };
  const drop = async (id: number) => {
    try { await removeSnack(teamId ?? 'qa-team', id); await qc.invalidateQueries({ queryKey: ['snacks', teamId] }); } catch (err) { toast.error(err instanceof CommsError ? err.message : 'Could not remove.'); }
  };

  return (
    <section className="rounded-lg border" data-testid="snack-schedule">
      <button type="button" className="flex min-h-[44px] w-full items-center justify-between p-4 text-left" aria-expanded={open}
        onClick={() => setOpen((o) => { try { localStorage.setItem(KEY, o ? '0' : '1'); } catch { /* private */ } return !o; })}>
        <span className="flex items-center gap-2 font-semibold"><Apple className="h-4 w-4" /> Snack schedule</span>
        <ChevronDown className={`h-5 w-5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="space-y-3 px-4 pb-4">
          {!live && <p className="text-sm text-muted-foreground">Sign in with your team to use the snack schedule.</p>}
          {live && error && <p className="text-sm text-destructive">{error instanceof CommsError ? error.message : 'Could not load the snack schedule.'}</p>}
          {live && (
            <>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name (shown as first name and last initial)" className="h-[44px] text-base md:text-sm" aria-label="Your name" />
              <ul className="divide-y rounded-md border">
                {upcoming.length === 0 && <li className="p-3 text-sm text-muted-foreground">No upcoming games or practices yet.</li>}
                {upcoming.map((e) => {
                  const s = byEvent.get(e.id);
                  return (
                    <li key={e.id} className="flex min-h-[52px] items-center justify-between gap-2 p-3 text-sm">
                      <span>{label(e)}</span>
                      {s ? (
                        <span className="flex items-center gap-2"><strong>{s.parent_name}</strong>
                          {isCoach && <Button type="button" variant="ghost" size="icon" className="h-[44px] w-[44px]" onClick={() => void drop(s.id)} aria-label={`Remove ${s.parent_name}`}><Trash2 className="h-4 w-4" /></Button>}
                        </span>
                      ) : (
                        <Button type="button" variant="outline" className="h-[44px]" onClick={() => void take(e)}>I'll bring snacks</Button>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="text-xs text-muted-foreground">The parent gets a reminder the day before. Coaches see everyone's full name; parents see first names.</p>
            </>
          )}
        </div>
      )}
    </section>
  );
}
