import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Seo } from '@/components/seo/Seo';
import { StopwatchScreen } from '@/components/stopwatch/StopwatchScreen';
import { useAuth } from '@/contexts/AuthContext';
import { usePlayers } from '@/hooks/usePlayers';
import { useCurrentTeam } from '@/hooks/useTeams';
import { testsForSport } from '@/data/benchmarkLibrary';

/** Full-screen stopwatch and camera. Optional link form: /stopwatch?players=id,id&test=test_key */
export default function Stopwatch() {
  const { user, isLoading: authLoading, isCoach } = useAuth();
  const { players, isLoading } = usePlayers();
  const { currentTeam } = useCurrentTeam();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  if (authLoading || isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }
  if (!user) return <Navigate to="/auth" replace />;
  if (!isCoach) {
    return (
      <main className="container max-w-md space-y-3 py-10 text-center">
        <h1 className="text-2xl font-black">Stopwatch</h1>
        <p className="text-muted-foreground">Timing players is for coaches on the team.</p>
        <Link to="/" className="inline-flex min-h-11 items-center font-semibold text-primary underline">Back to home</Link>
      </main>
    );
  }

  const wanted = (params.get('players') ?? '').split(',').filter((id) => players.some((p) => p.id === id));
  const close = () => { if (window.history.length > 1) navigate(-1); else navigate('/benchmarks'); };

  return (
    <>
      <Seo title="Stopwatch | CoachCompass" description="Time players one at a time or in lanes and save the results." path="/stopwatch" noindex />
      <StopwatchScreen
        players={players}
        tests={testsForSport(currentTeam?.sport)}
        initialPlayerIds={wanted.length > 0 ? wanted : undefined}
        initialTestKey={params.get('test') ?? undefined}
        onClose={close}
      />
    </>
  );
}
