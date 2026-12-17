import { useMemo } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ClipboardList, Layout } from 'lucide-react';
import { Header } from '@/components/Header';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DrillsBoard, type DrillsBoardInitial } from '@/components/whiteboard/DrillsBoard';
import { DrillInfo } from '@/components/drills/DrillInfo';
import { useAuth } from '@/contexts/AuthContext';
import { useCurrentTeam } from '@/hooks/useTeams';
import { ALL, getLibraryDrill, type DrillFilters } from '@/lib/drillCatalog';

/**
 * Drills and practice plans as their own page (they used to be reachable only through a view
 * toggle inside the Whiteboard). Deep links, used by the global search:
 *   /drills?drill=<id>   open that drill (board layout, or its write-up when it has no layout)
 *   /drills?skill=<id>   list drills for a skill, every sport
 *   /drills?q=<text>     list drills matching the text
 *   /drills?plans=1      open the practice plan builder
 */
export default function Drills() {
  const { isCoach, isLoading } = useAuth();
  const { currentTeam } = useCurrentTeam();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const drillId = params.get('drill') ?? undefined;
  const skill = params.get('skill') ?? undefined;
  const q = params.get('q') ?? undefined;
  const plans = params.get('plans') === '1';
  const nonce = params.get('n') ?? undefined;

  const initial = useMemo<DrillsBoardInitial | undefined>(() => {
    const filters: Partial<DrillFilters> | undefined = skill || q
      ? { ...(skill ? { skill, sport: ALL } : {}), ...(q ? { query: q } : {}) }
      : undefined;
    if (!drillId && !filters && !plans) return undefined;
    return { drillId, filters, planner: plans, nonce };
  }, [drillId, skill, q, plans, nonce]);

  // A library drill with no board layout shows its write-up instead.
  const textOnly = useMemo(() => {
    const d = drillId ? getLibraryDrill(drillId) : undefined;
    return d && !d.layout ? d : null;
  }, [drillId]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }
  if (!isCoach) return <Navigate to="/" replace />;

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-background" data-testid="drills-page">
      <Header />
      <div data-hide-when-maximized className="flex shrink-0 items-center gap-2 border-b bg-card px-2 py-1">
        <h1 className="min-w-0 flex-1 truncate px-1 text-sm font-semibold">Drills and practice plans</h1>
        <Button variant="outline" size="sm" className="h-11 gap-1.5 sm:h-9" onClick={() => navigate(`/drills?plans=1&n=${Date.now()}`)} data-testid="drills-open-plans">
          <ClipboardList className="h-4 w-4" />
          <span>Practice plans</span>
        </Button>
        <Link to="/whiteboard">
          <Button variant="ghost" size="sm" className="h-11 gap-1.5 sm:h-9" aria-label="Open the whiteboard">
            <Layout className="h-4 w-4" />
            <span className="hidden sm:inline">Whiteboard</span>
          </Button>
        </Link>
      </div>
      <DrillsBoard sport={currentTeam?.sport} initial={initial} />
      <Dialog open={!!textOnly} onOpenChange={(o) => { if (!o) navigate('/drills', { replace: true }); }}>
        <DialogContent className="max-h-[85vh] max-w-[92vw] overflow-y-auto sm:max-w-lg">
          <DialogHeader><DialogTitle>{textOnly?.name}</DialogTitle></DialogHeader>
          {textOnly && <DrillInfo drill={textOnly} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
