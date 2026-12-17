import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LifeBuoy, Loader2, Send } from 'lucide-react';
import { Header } from '@/components/Header';
import { Button } from '@/components/ui/button';
import { usePlatformAdmin } from '@/hooks/usePlatformAdmin';
import { SupportMarkdown } from '@/components/support/SupportMarkdown';
import { feedbackQaActive } from '@/lib/feedbackApi';
import { adminList, adminReply, adminStatus, type Conversation } from '@/lib/supportApi';

/**
 * Owner view of Help conversations (platform admins only; the API checks again). Each "Ask a person" card on the
 * EngineWare action list links here (?id=N). Text is already redacted: names, ages, health and contact details
 * were removed before storage. A reply typed here appears in the member's thread (History tab).
 */
export default function AdminSupport() {
  const isAdmin = usePlatformAdmin() || feedbackQaActive();
  const [params] = useSearchParams();
  const focus = Number(params.get('id') || 0);
  const [rows, setRows] = useState<Conversation[] | null>(null);
  const [spend, setSpend] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try { const r = await adminList(); setRows(r.conversations); setSpend(r.spend || {}); } catch (e) { setError(e instanceof Error ? e.message : String(e)); setRows([]); }
  }, []);
  useEffect(() => { if (isAdmin) void load(); }, [isAdmin, load]);
  useEffect(() => { if (focus && rows?.length) document.getElementById(`support-${focus}`)?.scrollIntoView({ block: 'start' }); }, [focus, rows]);

  const update = (c: Conversation) => setRows((cur) => (cur || []).map((x) => (x.id === c.id ? { ...x, ...c } : x)));
  const reply = async (c: Conversation) => {
    const text = (drafts[c.id] || '').trim();
    if (!text) return;
    setBusy(c.id);
    try { update((await adminReply(c.id, text)).conversation); setDrafts((d) => ({ ...d, [c.id]: '' })); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(null); }
  };
  const closeIt = async (c: Conversation) => {
    setBusy(c.id);
    try { update((await adminStatus(c.id, 'closed')).conversation); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(null); }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto w-full max-w-4xl space-y-4 px-4 py-6" data-testid="admin-support">
        <div className="flex items-center gap-3">
          <LifeBuoy className="h-7 w-7 shrink-0 text-primary" aria-hidden />
          <div className="min-w-0">
            <h1 className="text-2xl font-bold">Help conversations</h1>
            <p className="text-sm text-muted-foreground">Newest first. Text is redacted before storage. Your reply appears in the member's History tab.</p>
          </div>
        </div>
        {!isAdmin ? <p className="rounded-md border p-3 text-sm">Only CoachCompass platform admins can see this page.</p> : (
          <>
            <p className="text-xs text-muted-foreground" data-testid="admin-support-spend">
              AI spend today: ${Number(spend.tenant_today_usd ?? 0).toFixed(4)} for CoachCompass (cap ${spend.tenant_cap_usd ?? '?'}), ${Number(spend.global_today_usd ?? 0).toFixed(4)} across all apps (ceiling ${spend.global_ceiling_usd ?? '?'}).
            </p>
            {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
            {rows === null ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading</p> : rows.length === 0 ? (
              <p className="text-sm text-muted-foreground">No conversations yet.</p>
            ) : (
              <ul className="space-y-4">
                {rows.map((c) => (
                  <li key={c.id} id={`support-${c.id}`} className={`space-y-3 rounded-lg border p-3 ${c.id === focus ? 'ring-2 ring-primary' : ''}`} data-testid="admin-support-row">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="min-w-0 break-words font-medium">#{c.id} {c.title}</p>
                      <p className="text-xs text-muted-foreground">{c.lane === 'safeguarding' ? 'SAFEGUARDING · ' : ''}{c.status_label} · member {c.subject}</p>
                    </div>
                    <ol className="space-y-2">
                      {(c.messages || []).map((m) => (
                        <li key={m.id} className="rounded-md bg-muted/50 p-2">
                          <p className="mb-1 text-xs font-medium text-muted-foreground">{m.author}{m.ladder ? ` · ${m.ladder}` : ''}{m.helpful === false ? ' · not helpful' : m.helpful ? ' · helpful' : ''}</p>
                          <SupportMarkdown text={m.body_md} />
                          {m.attachments?.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer" className="block break-all text-xs text-primary underline">{u}</a>)}
                        </li>
                      ))}
                    </ol>
                    <label htmlFor={`reply-${c.id}`} className="text-sm font-medium">Reply to the member</label>
                    <textarea id={`reply-${c.id}`} rows={3} value={drafts[c.id] || ''} onChange={(e) => setDrafts((d) => ({ ...d, [c.id]: e.target.value }))}
                      className="w-full rounded-md border bg-background p-2.5 text-base" data-testid={`admin-support-reply-${c.id}`} />
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" className="min-h-11" disabled={busy === c.id || !(drafts[c.id] || '').trim()} onClick={() => void reply(c)} data-testid={`admin-support-send-${c.id}`}>
                        {busy === c.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}Send reply
                      </Button>
                      {c.status !== 'closed' ? <Button type="button" variant="outline" className="min-h-11" disabled={busy === c.id} onClick={() => void closeIt(c)}>Close</Button> : null}
                    </div>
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
