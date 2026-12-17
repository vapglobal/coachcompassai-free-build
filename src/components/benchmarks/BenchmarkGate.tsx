import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Timer, BellRing } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { usePlayers } from '@/hooks/usePlayers';
import { useTeamBenchmarks, benchmarkGaps } from '@/hooks/usePlayerBenchmarks';
import { testsForSport } from '@/data/benchmarkLibrary';
import { BenchmarkWizard } from './BenchmarkWizard';
import { useBannerSnooze } from '@/hooks/useBannerSnooze';
import { BannerControls } from '@/components/ui/banner-controls';
import { useCurrentTeam } from '@/hooks/useTeams';

/**
 * Benchmark reminder: any player on the current team without a recorded / N/A / not-yet answer for every
 * core test shows this banner; "Record now" opens the wizard. Covers single adds, Quick Add and CSV import.
 */
export function BenchmarkGate() {
  const { isCoach } = useAuth();
  const { players, isLoading: playersLoading } = usePlayers();
  const { rows, isLoading, error, sport } = useTeamBenchmarks();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'missing' | 'reminders'>('missing');
  const { currentTeam } = useCurrentTeam();
  const banner = useBannerSnooze(`benchmark-reminder:${currentTeam?.id ?? 'none'}`);

  const gaps = useMemo(() => benchmarkGaps(players.map(p => p.id), rows, sport), [players, rows, sport]);
  const ready = isCoach && !playersLoading && !isLoading && !error;

  // The wizard opens only when the coach taps "Record now". It used to open by itself as soon as players existed,
  // which put a new coach into benchmark pages in the middle of team setup (owner report 2026-11-08).

  if (!ready || banner.hidden || (gaps.missing.length === 0 && gaps.notYet === 0)) return null;

  const ids = mode === 'missing' ? gaps.missing : gaps.notYetPlayers;
  const preselect = players.filter(p => ids.includes(p.id)).map(p => p.id);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/40 bg-primary/10 p-4">
        <div className="flex items-start gap-3">
          <BellRing className="mt-0.5 h-5 w-5 text-primary" />
          <div>
            <p className="font-bold leading-tight">
              {gaps.missing.length > 0
                ? `${gaps.missing.length} player${gaps.missing.length === 1 ? '' : 's'} need starting benchmarks`
                : `${gaps.notYet} benchmark${gaps.notYet === 1 ? '' : 's'} still "Not yet"`}
            </p>
            <p className="text-sm leading-tight text-muted-foreground">Speed, agility, strength, jumps and sport skills. Record any test for any players, whenever it suits you.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild><Link to="/benchmarks">Test guide</Link></Button>
          <Button size="sm" onClick={() => { setMode(gaps.missing.length ? 'missing' : 'reminders'); setOpen(true); }}>
            <Timer className="mr-2 h-4 w-4" /> Record now
          </Button>
          <BannerControls label="benchmark reminder" onSnooze={banner.snooze} onDismiss={banner.dismiss} />
        </div>
      </div>
      <BenchmarkWizard
        open={open}
        onDone={() => { sessionStorage.setItem('coachcompass:benchmarks-skipped', '1'); setOpen(false); }}
        players={players}
        preselect={preselect}
        tests={testsForSport(sport)}
      />
    </>
  );
}
