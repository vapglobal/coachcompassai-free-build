import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Loader2, MessageSquarePlus } from 'lucide-react';
import { Header } from '@/components/Header';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { usePlatformAdmin } from '@/hooks/usePlatformAdmin';
import { STATUS_TONE } from '@/components/feedback/FeedbackSheet';
import {
  feedbackQaActive, KIND_LABEL, listAll, setFeedbackStatus, STATUS_LABEL, type FeedbackItem, type FeedbackStatus,
} from '@/lib/feedbackApi';

/**
 * Admin view of every in-app feedback item (platform admins only; the API checks again).
 * Each item's EngineWare action-list card links here (?id=N). Changing the status here updates that card,
 * and the coach sees the new status under My requests.
 */
export default function AdminFeedback() {
  const isAdmin = usePlatformAdmin() || feedbackQaActive();
  const [params] = useSearchParams();
  const focus = Number(params.get('id') || 0);
  const [items, setItems] = useState<FeedbackItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [saving, setSaving] = useState<number | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try { setItems((await listAll()).items); } catch (e) { setError(e instanceof Error ? e.message : String(e)); setItems([]); }
  }, []);
  useEffect(() => { if (isAdmin) void load(); }, [isAdmin, load]);
  useEffect(() => {
    if (focus && items?.length) document.getElementById(`feedback-${focus}`)?.scrollIntoView({ block: 'center' });
  }, [focus, items]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (items || []).filter((it) => !t || `${it.title} ${it.details} ${it.user_email ?? ''}`.toLowerCase().includes(t));
  }, [items, q]);

  const change = async (it: FeedbackItem, status: FeedbackStatus) => {
    setSaving(it.id);
    try {
      const r = await setFeedbackStatus(it.id, status);
      setItems((cur) => (cur || []).map((x) => (x.id === it.id ? { ...x, ...r.item } : x)));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container max-w-4xl space-y-4 py-6">
        <div className="flex items-center gap-3">
          <MessageSquarePlus className="h-7 w-7 text-primary" aria-hidden />
          <div>
            <h1 className="text-2xl font-bold">Feature requests &amp; feedback</h1>
            <p className="text-sm text-muted-foreground">Everything coaches sent from the app, newest first. Status changes sync to the EngineWare action list.</p>
          </div>
        </div>
        {!isAdmin ? (
          <p className="rounded-md border p-3 text-sm">Only CoachCompass platform admins can see this page.</p>
        ) : (
          <>
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search titles, details or email" className="h-11 text-base" aria-label="Search feedback" />
            {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
            {items === null ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading</p>
            ) : shown.length === 0 ? (
              <p className="text-sm text-muted-foreground">No feedback yet.</p>
            ) : (
              <ul className="space-y-2" data-testid="admin-feedback-list">
                {shown.map((it) => (
                  <li key={it.id} id={`feedback-${it.id}`} className={`rounded-md border p-3 ${focus === it.id ? 'ring-2 ring-primary' : ''}`}>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="break-words font-medium">{it.is_test ? '[TEST] ' : ''}{it.title}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                          <Badge variant="outline">{KIND_LABEL[it.kind]}</Badge>
                          <span className={`rounded px-1.5 py-0.5 font-medium ${STATUS_TONE[it.status]}`}>{STATUS_LABEL[it.status]}</span>
                          <span>#{it.id}</span>
                          <span>{new Date(it.created_at).toLocaleString()}</span>
                          <span>{it.votes} vote{it.votes === 1 ? '' : 's'}</span>
                          {it.duplicate_of ? <span>duplicate of #{it.duplicate_of}</span> : null}
                          {it.user_email ? <span className="break-all">{it.user_email}</span> : null}
                        </div>
                      </div>
                      <Select value={it.status} onValueChange={(v) => void change(it, v as FeedbackStatus)} disabled={saving === it.id}>
                        <SelectTrigger className="h-11 w-full text-base sm:w-44" aria-label={`Status of #${it.id}`}><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {(Object.keys(STATUS_LABEL) as FeedbackStatus[]).map((s) => <SelectItem key={s} value={s} className="min-h-11">{STATUS_LABEL[s]}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    {it.details ? <p className="mt-2 whitespace-pre-wrap break-words text-sm">{it.details}</p> : null}
                    {it.screenshots.length ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {it.screenshots.map((u) => (
                          <a key={u} href={u} target="_blank" rel="noreferrer" className="block">
                            <img src={u} alt="Screenshot sent with this item" className="h-20 w-20 rounded border object-cover" />
                          </a>
                        ))}
                      </div>
                    ) : null}
                    {it.context ? (
                      <p className="mt-2 break-words text-xs text-muted-foreground">
                        {Object.entries(it.context).filter(([k]) => k !== 'user_agent').map(([k, v]) => `${k}: ${v}`).join(' | ')}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>
    </div>
  );
}
