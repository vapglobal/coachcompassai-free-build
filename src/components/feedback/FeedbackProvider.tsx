import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { LifeBuoy } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { isDemoMode } from '@/lib/demoTeam';
import { fetchEntitlement } from '@/lib/billing';
import { feedbackQaActive, type FeedbackKind } from '@/lib/feedbackApi';
import { useCurrentTeam } from '@/hooks/useTeams';
import { WayfinderLauncher, type LauncherTab } from '@/components/support/WayfinderLauncher';

/**
 * One Help launcher for the whole app (EngineWare Wayfinder support module, phase 1): the floating button in the
 * lower-right corner opens Ask, Guides, History and Requests. The account menu and Settings "Feature requests &
 * feedback" buttons open the same launcher on its Requests tab (the in-app feedback sheet lives there now).
 */
interface FeedbackApi { open: (kind?: FeedbackKind) => void; openHelp: (tab?: LauncherTab) => void }
const Ctx = createContext<FeedbackApi>({ open: () => undefined, openHelp: () => undefined });
export const useFeedback = () => useContext(Ctx);
export const useHelp = () => useContext(Ctx).openHelp;

/** Pages where something else already owns the bottom-right corner, or nobody is signed in yet. */
const NO_FLOATING_BUTTON = [/^\/whiteboard/, /^\/auth/, /^\/reset-password/, /^\/join\//, /^\/\.lovable\//, /^\/get$/];

/** Signed-in members only (the teams query is shared with the rest of the app, so it adds no request). One tree, so a draft survives closing the sheet. */
function TeamAwareLauncher(props: Omit<React.ComponentProps<typeof WayfinderLauncher>, 'teamId'>) {
  const { currentTeam } = useCurrentTeam();
  return <WayfinderLauncher {...props} teamId={currentTeam?.id ?? null} />;
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<LauncherTab>('ask');
  const [kind, setKind] = useState<FeedbackKind>('idea');
  const [plan, setPlan] = useState<string | null>(null);
  const qa = feedbackQaActive();
  const signedIn = qa || (Boolean(user) && !isDemoMode());

  const show = useCallback((k: FeedbackKind = 'idea') => { setKind(k); setTab('requests'); setOpen(true); }, []);
  const openHelp = useCallback((t: LauncherTab = 'ask') => { setTab(t); setOpen(true); }, []);
  const api = useMemo(() => ({ open: show, openHelp }), [show, openHelp]);

  // The plan rides along with each feedback item; looked up once, only when the launcher opens.
  useEffect(() => {
    if (!open || plan !== null || !user?.id || qa) return;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 4000);
    fetchEntitlement(user.id, ctl.signal)
      .then((e) => setPlan(e.plan || e.phase || ''))
      .catch(() => setPlan(''))
      .finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); ctl.abort(); };
  }, [open, plan, user?.id, qa]);

  const showButton = signedIn && !NO_FLOATING_BUTTON.some((re) => re.test(pathname)) && !/^\/help(\/|$)/.test(pathname);
  const common = { open, onOpenChange: setOpen, tab, onTabChange: setTab, plan: qa ? 'qa' : plan, requestKind: kind };

  return (
    <Ctx.Provider value={api}>
      {children}
      {showButton ? (
        <button
          type="button"
          onClick={() => openHelp('ask')}
          aria-label="Help: ask a question, guides, feature requests"
          title="Help"
          data-global-support="wayfinder"
          data-testid="wayfinder-fab"
          className="fixed right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg ring-1 ring-black/10 transition hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none motion-reduce:hover:scale-100 print:hidden"
          style={{ bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
        >
          <LifeBuoy className="h-6 w-6" aria-hidden />
        </button>
      ) : null}
      {qa ? (
        <WayfinderLauncher {...common} signedIn teamId="qa-team" />
      ) : signedIn ? (
        <TeamAwareLauncher {...common} signedIn />
      ) : (
        <WayfinderLauncher {...common} signedIn={false} teamId={null} />
      )}
    </Ctx.Provider>
  );
}

export default FeedbackProvider;
