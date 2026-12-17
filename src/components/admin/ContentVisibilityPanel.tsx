import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useContentVisibility } from '@/hooks/useContentVisibility';
import { fetchVisibilityRows, VISIBILITY_QUERY_KEY, visibilityTable } from '@/hooks/useContentVisibilitySync';
import { useLeagueIndex } from '@/hooks/useLeagues';
import { usePlatformAdmin } from '@/hooks/usePlatformAdmin';
import { allContent, type ContentItem } from '@/lib/contentVisibility/registry';
import { getSnapshot, setRows } from '@/lib/contentVisibility/store';
import {
  CONTENT_KINDS, VISIBILITY_OPTIONS, DEFAULT_VISIBILITY, withSetting,
  type ContentKind, type Visibility,
} from '@/lib/contentVisibility/visibility';
import { isDemoMode } from '@/lib/demoTeam';
import { cn } from '@/lib/utils';

type KindFilter = ContentKind | 'all';
type StateFilter = Visibility | 'any';

const STATE_LABEL: Record<Visibility, string> = { everyone: 'Everyone', my_teams: 'My teams', admins: 'Admins only', hidden: 'Hidden' };

function Chip({ active, onClick, children, testId }: { active: boolean; onClick: () => void; children: React.ReactNode; testId?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-testid={testId}
      className={cn(
        'inline-flex min-h-[44px] items-center gap-1 rounded-full border px-3 text-sm',
        active ? 'border-primary bg-primary text-primary-foreground' : 'bg-background hover:bg-muted',
      )}
    >
      {children}
    </button>
  );
}

/** What a failed save means, in plain words. */
export function saveErrorMessage(message: string): string {
  if (/content_visibility/i.test(message) && /(does not exist|schema cache|relation|not found)/i.test(message)) {
    return 'The visibility table is not set up yet. Apply the content_visibility migration in Supabase, then try again.';
  }
  if (/row-level security|permission denied|not authorized/i.test(message)) {
    return 'Only a platform admin can change what is visible.';
  }
  return `Not saved: ${message}`;
}

/**
 * Settings > Content: "Visible to" for every league rule set, playbook, play library and drill book.
 * Platform admins only. A head coach, a team admin and every demo visitor get nothing here.
 */
export function ContentVisibilityPanel() {
  const isPlatformAdmin = usePlatformAdmin();
  const qc = useQueryClient();
  const { data: leagueIndex } = useLeagueIndex();
  const { settingOf } = useContentVisibility();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<KindFilter>('all');
  const [state, setState] = useState<StateFilter>('any');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState<string | null>(null);

  const load = useQuery({ queryKey: VISIBILITY_QUERY_KEY, queryFn: fetchVisibilityRows, staleTime: 5 * 60_000, retry: false, enabled: isPlatformAdmin });

  const items = useMemo(() => allContent(leagueIndex?.leagues ?? []), [leagueIndex]);

  const query = q.trim().toLowerCase();
  const matchesText = (i: ContentItem) => !query || `${i.label} ${i.description} ${i.key}`.toLowerCase().includes(query);
  const matchesKind = (i: ContentItem) => kind === 'all' || i.kind === kind;
  const matchesState = (i: ContentItem) => state === 'any' || settingOf(i.kind, i.key) === state;

  // Counts follow the other active filters, so a chip number is what it would show.
  const kindCount = (k: KindFilter) => items.filter((i) => matchesText(i) && matchesState(i) && (k === 'all' || i.kind === k)).length;
  const stateCount = (s: StateFilter) => items.filter((i) => matchesText(i) && matchesKind(i) && (s === 'any' || settingOf(i.kind, i.key) === s)).length;

  const shown = items
    .filter((i) => matchesText(i) && matchesKind(i) && matchesState(i))
    .sort((a, b) => {
      // Anything switched away from "everyone" first, then by kind, then by name.
      const sa = settingOf(a.kind, a.key) === DEFAULT_VISIBILITY ? 1 : 0;
      const sb = settingOf(b.kind, b.key) === DEFAULT_VISIBILITY ? 1 : 0;
      if (sa !== sb) return sa - sb;
      const ka = CONTENT_KINDS.findIndex((k) => k.kind === a.kind);
      const kb = CONTENT_KINDS.findIndex((k) => k.kind === b.kind);
      return ka - kb || a.label.localeCompare(b.label);
    });

  // Never rendered for a head coach, a team admin or a demo visitor.
  if (isDemoMode() || !isPlatformAdmin) return null;

  const change = async (item: ContentItem, next: Visibility) => {
    const id = `${item.kind}:${item.key}`;
    const before = getSnapshot().rows;
    const note = reason.trim() || null;
    setSaving(id);
    setRows(withSetting(before, { content_kind: item.kind, content_key: item.key, visibility: next, reason: note }));
    const table = visibilityTable();
    const { error } = next === DEFAULT_VISIBILITY
      ? await table.delete().eq('content_kind', item.kind).eq('content_key', item.key)
      : await table.upsert({ content_kind: item.kind, content_key: item.key, visibility: next, reason: note }, { onConflict: 'content_kind,content_key' });
    setSaving(null);
    if (error) {
      setRows(before);
      toast.error(saveErrorMessage(error.message));
      return;
    }
    toast.success(`${item.label}: ${STATE_LABEL[next].toLowerCase()}`);
    void qc.invalidateQueries({ queryKey: VISIBILITY_QUERY_KEY });
  };

  const hiddenCount = items.filter((i) => settingOf(i.kind, i.key) !== DEFAULT_VISIBILITY).length;

  return (
    <Card data-testid="content-visibility-panel">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Eye className="h-5 w-5" aria-hidden /> Content visibility
        </CardTitle>
        <CardDescription>
          Choose who sees each league rule set, playbook, play library and drill book. Switching something off only hides it:
          it stays built into the app and can be switched back on at any time.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {load.error && (
          <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm" data-testid="visibility-load-error">
            {saveErrorMessage(load.error.message)} Until then every item shows as visible to everyone, except anything this device already had switched off.
          </p>
        )}

        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`Search ${items.length} items by name`}
            aria-label="Search content"
            data-testid="visibility-search"
            className="h-11 pl-9 text-base md:text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by kind">
          <Chip active={kind === 'all'} onClick={() => setKind('all')} testId="visibility-kind-all">All {kindCount('all')}</Chip>
          {CONTENT_KINDS.map((k) => (
            <Chip key={k.kind} active={kind === k.kind} onClick={() => setKind(k.kind)} testId={`visibility-kind-${k.kind}`}>
              {k.plural} {kindCount(k.kind)}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by who sees it">
          <Chip active={state === 'any'} onClick={() => setState('any')} testId="visibility-state-any">Any setting {stateCount('any')}</Chip>
          {VISIBILITY_OPTIONS.map((o) => (
            <Chip key={o.value} active={state === o.value} onClick={() => setState(o.value)} testId={`visibility-state-${o.value}`}>
              {o.label} {stateCount(o.value)}
            </Chip>
          ))}
        </div>

        <div>
          <label htmlFor="visibility-reason" className="mb-0.5 block text-xs font-medium text-muted-foreground">
            Reason for the next change (optional, saved with it)
          </label>
          <Input
            id="visibility-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            placeholder="For example: league asked us to take it down"
            className="h-11 text-base md:text-sm"
          />
        </div>

        <p className="text-xs text-muted-foreground" aria-live="polite">
          {shown.length} shown, {hiddenCount} not visible to everyone.
        </p>

        <ul className="divide-y rounded-md border" data-testid="visibility-list">
          {shown.length === 0 && <li className="p-4 text-sm text-muted-foreground">Nothing matches. Clear the search or a filter.</li>}
          {shown.map((item) => {
            const current = settingOf(item.kind, item.key);
            const id = `${item.kind}:${item.key}`;
            return (
              <li key={id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between" data-testid={`visibility-row-${item.kind}-${item.key}`}>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    <span className="min-w-0 break-words">{item.label}</span>
                    <Badge variant="outline" className="text-[11px]">{CONTENT_KINDS.find((k) => k.kind === item.kind)?.label}</Badge>
                    {current !== DEFAULT_VISIBILITY && (
                      <Badge variant={current === 'hidden' ? 'destructive' : 'secondary'} className="gap-1 text-[11px]">
                        {current === 'hidden' && <EyeOff className="h-3 w-3" aria-hidden />}
                        {STATE_LABEL[current]}
                      </Badge>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">{item.description}</p>
                </div>
                <div className="sm:w-48 sm:shrink-0">
                  <Select value={current} onValueChange={(v) => void change(item, v as Visibility)} disabled={saving === id}>
                    <SelectTrigger className="h-11 text-base md:text-sm" aria-label={`Visible to, ${item.label}`} data-testid={`visibility-select-${item.kind}-${item.key}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {VISIBILITY_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={o.value} className="min-h-[44px]">{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-muted-foreground">
          {VISIBILITY_OPTIONS.map((o) => `${o.label}: ${o.help}`).join(' ')}
        </p>
      </CardContent>
    </Card>
  );
}
