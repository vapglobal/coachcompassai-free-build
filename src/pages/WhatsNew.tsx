import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, BookOpen, ChevronDown, Loader2, Search, Smartphone } from 'lucide-react';
import { Header } from '@/components/Header';
import { Seo } from '@/components/seo/Seo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/contexts/AuthContext';
import { trackEvent } from '@/lib/analytics';
import { getFeatureUpdate, type FeatureUpdate } from '@/data/featureUpdates';
import { isRead, markSeen, matchesViewer, setFeatureUpdatesOff, updatesForRole } from '@/lib/whatsNew';
import { shortDate } from '@/lib/whatsNewNotifications';
import { NotificationsList } from '@/components/whatsnew/NotificationsList';
import { useNotifications, useShowUpdate, useViewer, useWhatsNewState } from '@/components/whatsnew/useWhatsNew';

const wide = (): boolean => {
  try { return window.matchMedia('(min-width: 640px)').matches; } catch { return false; }
};

/** A section that opens and closes, remembers the choice on this device, and starts closed on a phone. */
function Section({ id, title, count, defaultOpen, children }: { id: string; title: string; count?: string; defaultOpen: boolean; children: React.ReactNode }) {
  const key = `coachcompass:whatsnew:ui:${id}`;
  const [open, setOpen] = useState(() => {
    try {
      const saved = window.localStorage.getItem(key);
      if (saved === '1' || saved === '0') return saved === '1';
    } catch { /* storage blocked */ }
    return defaultOpen;
  });
  const toggle = (next: boolean) => {
    setOpen(next);
    try { window.localStorage.setItem(key, next ? '1' : '0'); } catch { /* storage blocked */ }
  };
  return (
    <Collapsible open={open} onOpenChange={toggle} className="rounded-lg border bg-card" data-testid={`whats-new-section-${id}`}>
      <CollapsibleTrigger className="flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-left text-base font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span>{title}{count ? <span className="ml-2 text-sm font-normal text-muted-foreground">{count}</span> : null}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </CollapsibleTrigger>
      <CollapsibleContent className="px-3 pb-3">{children}</CollapsibleContent>
    </Collapsible>
  );
}

function UpdateItem({ update, unread, canShow, highlighted, onShow, onGuide }: {
  update: FeatureUpdate; unread: boolean; canShow: boolean; highlighted: boolean; onShow: () => void; onGuide: () => void;
}) {
  const [open, setOpen] = useState(() => highlighted || wide());
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (highlighted) { setOpen(true); ref.current?.scrollIntoView?.({ block: 'center' }); }
  }, [highlighted]);
  return (
    <li ref={ref} className={`rounded-lg border bg-card p-3 ${highlighted ? 'border-primary ring-1 ring-primary' : ''}`} data-testid="whats-new-item" data-update={update.id}>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>{shortDate(update.date)}</span>
        {unread && <Badge data-testid="whats-new-badge-new">New</Badge>}
        {update.platform === 'app' && <Badge variant="outline" className="gap-1"><Smartphone className="h-3 w-3" aria-hidden />iPhone app</Badge>}
      </div>
      <h2 className="mt-1 text-lg font-bold leading-tight">{update.title}</h2>
      <p className="mt-1 text-base leading-snug text-muted-foreground">{update.benefit}</p>
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger className="mt-1 flex min-h-11 items-center gap-1 text-sm font-medium text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring" data-testid="whats-new-how-toggle">
          How to use it<ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ol className="list-decimal space-y-1 pb-2 pl-5 text-base" data-testid="whats-new-how">
            {update.howTo.map((line) => <li key={line}>{line}</li>)}
          </ol>
        </CollapsibleContent>
      </Collapsible>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        {canShow ? (
          <Button type="button" className="min-h-11" onClick={onShow} data-testid="whats-new-item-show">
            Show me<ArrowRight className="ml-1 h-4 w-4" aria-hidden />
          </Button>
        ) : (
          <p className="flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground"><Smartphone className="h-4 w-4" aria-hidden />Open the iPhone app to try it.</p>
        )}
        <Button asChild variant="outline" className="min-h-11">
          <Link to={`/help/${update.helpSlug}`} onClick={onGuide} data-testid="whats-new-item-guide">
            <BookOpen className="mr-1.5 h-4 w-4" aria-hidden />Read the guide
          </Link>
        </Button>
      </div>
    </li>
  );
}

/**
 * /whats-new lists every feature update for this member, newest first, with search.
 * /whats-new/<id> is the address notifications use: it opens that feature's screen and starts its guided tour.
 */
export default function WhatsNew() {
  const { updateId } = useParams();
  const { isLoading } = useAuth();
  const viewer = useViewer();
  const state = useWhatsNewState(viewer.userId);
  const showUpdate = useShowUpdate();
  const [query, setQuery] = useState('');
  const handled = useRef<string | null>(null);

  // A notification or a link to one update: go to the feature and start the tour, once.
  useEffect(() => {
    if (!updateId || !viewer.ready || handled.current === updateId) return;
    handled.current = updateId;
    const update = getFeatureUpdate(updateId);
    if (!update) return;
    if (matchesViewer(update, viewer)) showUpdate(update, 'link', { replace: true });
    else if (matchesViewer(update, { ...viewer, isApp: true })) markSeen(viewer.userId, [update.id]);
  }, [updateId, viewer, showUpdate]);

  const updates = useMemo(() => updatesForRole(viewer), [viewer]);
  const shown = useMemo(() => {
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return updates;
    return updates.filter((u) => {
      const hay = `${u.title} ${u.benefit} ${u.howTo.join(' ')}`.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    });
  }, [updates, query]);
  const { items: notifications, unread: unreadCount, markAllRead } = useNotifications();

  return (
    <div className="min-h-screen bg-background">
      <Seo title="What's new | CoachCompass" description="New CoachCompass features as they arrive." path="/whats-new" noindex />
      <Header />
      <main className="mx-auto w-full max-w-2xl space-y-4 px-4 py-6" data-testid="whats-new-page">
        <div>
          <h1 className="text-2xl font-bold">What's new</h1>
          <p className="text-base text-muted-foreground">New features as they arrive, newest first.</p>
        </div>
        {!viewer.userId ? (
          isLoading ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden />Loading</p>
          ) : (
            <p className="rounded-md border p-3 text-base" data-testid="whats-new-signin">
              <Link to="/auth" className="font-medium text-primary underline">Sign in</Link> to see what is new in CoachCompass.
            </p>
          )
        ) : (
          <>
            <Section id="notifications" title="Notifications" count={unreadCount > 0 ? `${unreadCount} new` : undefined} defaultOpen={wide()}>
              <NotificationsList
                items={notifications}
                emptyText={state.off ? 'Feature updates are switched off. Turn them on under Settings below.' : undefined}
                onMarkAllRead={markAllRead}
              />
            </Section>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search updates"
                aria-label="Search updates"
                className="h-11 pl-9 text-base"
                data-testid="whats-new-search"
              />
            </div>
            <p className="text-sm text-muted-foreground" aria-live="polite" data-testid="whats-new-count">
              {shown.length} {shown.length === 1 ? 'update' : 'updates'}
            </p>
            {shown.length === 0 ? (
              <p className="rounded-md border p-3 text-base" data-testid="whats-new-empty">No update matches. Try another word.</p>
            ) : (
              <ul className="space-y-3" data-testid="whats-new-list">
                {shown.map((u) => (
                  <UpdateItem
                    key={u.id}
                    update={u}
                    unread={!state.off && !isRead(state, u.id) && matchesViewer(u, viewer)}
                    canShow={matchesViewer(u, viewer)}
                    highlighted={updateId === u.id}
                    onShow={() => showUpdate(u, 'page')}
                    onGuide={() => { markSeen(viewer.userId, [u.id]); trackEvent('whats_new', { action: 'guide', update: u.id }); }}
                  />
                ))}
              </ul>
            )}

            <Section id="settings" title="Settings" defaultOpen={false}>
              <label htmlFor="feature-updates-toggle" className="flex min-h-11 items-start justify-between gap-3">
                <span>
                  <span className="block text-base font-semibold">Feature updates</span>
                  <span className="block text-sm text-muted-foreground">Show a short card when a new feature arrives. Everything stays on this page either way.</span>
                </span>
                <Switch
                  id="feature-updates-toggle"
                  className="mt-1"
                  checked={!state.off}
                  onCheckedChange={(on) => { setFeatureUpdatesOff(viewer.userId, !on); trackEvent('whats_new', { action: on ? 'updates_on' : 'updates_off' }); }}
                  data-testid="feature-updates-toggle"
                />
              </label>
            </Section>
          </>
        )}
      </main>
    </div>
  );
}
