import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, Bot, History, Lightbulb, Loader2, MessageCircleQuestion, Plus, Send, ShieldAlert, ThumbsDown, ThumbsUp, Trash2, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ContextComposer } from '@/components/shared/ContextComposer';
import { FeedbackPanel } from '@/components/feedback/FeedbackSheet';
import { MAX_SCREENSHOT_BYTES, uploadScreenshots, type FeedbackKind } from '@/lib/feedbackApi';
import {
  ask, deleteConversation, escalate, getArticle, getConfig, getConversation, listArticles, listConversations, rateMessage,
  SupportError, type Article, type ArticleCard, type Conversation, type SupportConfig, type SupportMessage,
} from '@/lib/supportApi';
import { SupportMarkdown } from './SupportMarkdown';

export type LauncherTab = 'ask' | 'help' | 'history' | 'requests';

export interface WayfinderLauncherProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tab: LauncherTab;
  onTabChange: (tab: LauncherTab) => void;
  signedIn: boolean;
  teamId: string | null;
  plan?: string | null;
  requestKind?: FeedbackKind;
}

const shortDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

/**
 * The CoachCompass Help launcher (EngineWare Wayfinder module, phase 1): Ask (AI answers from approved help
 * articles, with sources), Help (the articles), History (my conversations, with the team's replies) and
 * Requests (the existing feature-request form). Signed-in members only.
 */
export function WayfinderLauncher({ open, onOpenChange, tab, onTabChange, signedIn, teamId, plan, requestKind = 'idea' }: WayfinderLauncherProps) {
  const [cfg, setCfg] = useState<SupportConfig | null>(null);
  const [acked, setAcked] = useState<boolean | null>(null);
  const [conv, setConv] = useState<Conversation | null>(null);
  const [history, setHistory] = useState<Conversation[] | null>(null);
  const close = useCallback(() => onOpenChange(false), [onOpenChange]);

  const loadHistory = useCallback(async () => {
    try {
      const r = await listConversations();
      setHistory(r.conversations);
      setAcked(r.ai_disclosure_acknowledged);
    } catch { setHistory([]); }
  }, []);

  useEffect(() => {
    if (!open || !signedIn) return;
    if (!cfg) getConfig().then(setCfg).catch(() => undefined);
    if (acked === null) void loadHistory();
  }, [open, signedIn, cfg, acked, loadHistory]);
  useEffect(() => { if (open && signedIn && tab === 'history') void loadHistory(); }, [open, signedIn, tab, loadHistory]);

  const openConversation = async (id: number) => {
    try { setConv((await getConversation(id)).conversation); onTabChange('ask'); } catch { /* stays on history */ }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-3 overflow-y-auto p-4 sm:max-w-lg" data-testid="wayfinder-sheet">
        <SheetHeader className="pr-10 text-left">
          <SheetTitle>Help</SheetTitle>
          <SheetDescription>Ask a question, read the guides, follow your requests.</SheetDescription>
        </SheetHeader>
        {!signedIn ? (
          <p className="rounded-md border p-3 text-sm" data-testid="wayfinder-signin">Sign in to your CoachCompass account to use Help.</p>
        ) : (
          <Tabs value={tab} onValueChange={(v) => onTabChange(v as LauncherTab)} className="flex min-h-0 flex-1 flex-col gap-3">
            <TabsList className="grid h-auto w-full grid-cols-4">
              <TabsTrigger value="ask" className="min-h-11 flex-col gap-0.5 px-1 text-xs sm:flex-row sm:gap-1.5 sm:text-sm" data-testid="wayfinder-tab-ask"><MessageCircleQuestion className="h-4 w-4" aria-hidden />Ask</TabsTrigger>
              <TabsTrigger value="help" className="min-h-11 flex-col gap-0.5 px-1 text-xs sm:flex-row sm:gap-1.5 sm:text-sm" data-testid="wayfinder-tab-help"><BookOpen className="h-4 w-4" aria-hidden />Guides</TabsTrigger>
              <TabsTrigger value="history" className="min-h-11 flex-col gap-0.5 px-1 text-xs sm:flex-row sm:gap-1.5 sm:text-sm" data-testid="wayfinder-tab-history"><History className="h-4 w-4" aria-hidden />History</TabsTrigger>
              <TabsTrigger value="requests" className="min-h-11 flex-col gap-0.5 px-1 text-xs sm:flex-row sm:gap-1.5 sm:text-sm" data-testid="wayfinder-tab-requests"><Lightbulb className="h-4 w-4" aria-hidden />Requests</TabsTrigger>
            </TabsList>
            <TabsContent value="ask" className="mt-0 space-y-3">
              <AskPanel cfg={cfg} acked={acked} setAcked={setAcked} conv={conv} setConv={setConv} onNavigate={close} />
            </TabsContent>
            <TabsContent value="help" className="mt-0">
              <GuidesPanel onNavigate={close} />
            </TabsContent>
            <TabsContent value="history" className="mt-0">
              <HistoryPanel items={history} onOpen={openConversation} onNew={() => { setConv(null); onTabChange('ask'); }}
                onDelete={async (id) => { await deleteConversation(id).catch(() => undefined); if (conv?.id === id) setConv(null); void loadHistory(); }} />
            </TabsContent>
            <TabsContent value="requests" className="mt-0 space-y-3">
              <FeedbackPanel open={open && tab === 'requests'} signedIn teamId={teamId} plan={plan} initialKind={requestKind} />
            </TabsContent>
          </Tabs>
        )}
      </SheetContent>
    </Sheet>
  );
}

function AskPanel({ cfg, acked, setAcked, conv, setConv, onNavigate }: {
  cfg: SupportConfig | null; acked: boolean | null; setAcked: (v: boolean) => void;
  conv: Conversation | null; setConv: (c: Conversation | null) => void; onNavigate: () => void;
}) {
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [disclosure, setDisclosure] = useState<string | null>(null);
  const [escalating, setEscalating] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const maxLen = cfg?.limits?.question_chars ?? 1200;
  const needsAck = acked !== true;
  const disclosureText = disclosure || cfg?.disclosure || 'You are chatting with an AI assistant, not a person. It answers only from CoachCompass help articles.';

  useEffect(() => { endRef.current?.scrollIntoView?.({ block: 'end' }); }, [conv?.messages?.length]);

  const send = async () => {
    const text = q.trim();
    if (text.length < 3 || busy) return;
    setBusy(true); setError(null);
    try {
      const r = await ask(text, conv?.id ?? null, true);
      setAcked(true); setDisclosure(null);
      setConv(r.conversation);
      setQ('');
    } catch (e) {
      if (e instanceof SupportError && e.status === 428) { setAcked(false); setDisclosure(e.disclosure || null); }
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally { setBusy(false); }
  };

  const rate = async (m: SupportMessage, helpful: boolean) => {
    if (!conv) return;
    setConv({ ...conv, messages: conv.messages?.map((x) => (x.id === m.id ? { ...x, helpful } : x)) });
    await rateMessage(m.id, helpful).catch(() => undefined);
  };

  const waiting = conv && (conv.status === 'escalated' || conv.status === 'owner_replied');

  return (
    <div className="space-y-3" data-testid="wayfinder-ask">
      {needsAck ? (
        <div className="flex gap-2 rounded-md border border-primary/40 bg-primary/5 p-3 text-sm" role="note" data-testid="wayfinder-disclosure">
          <Bot className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
          <p>{disclosureText} Sending your first question means you understand this.</p>
        </div>
      ) : null}
      {conv ? (
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-xs text-muted-foreground">{conv.status_label}</p>
          <Button type="button" variant="ghost" className="min-h-11 shrink-0" onClick={() => setConv(null)} data-testid="wayfinder-new"><Plus className="mr-1.5 h-4 w-4" aria-hidden />New question</Button>
        </div>
      ) : null}
      <ol className="space-y-3" aria-live="polite" data-testid="wayfinder-thread">
        {(conv?.messages ?? []).map((m) => <MessageRow key={m.id} m={m} onRate={rate} onNavigate={onNavigate} />)}
      </ol>
      <div ref={endRef} />
      {conv && !waiting && conv.messages?.some((m) => m.author === 'assistant') ? (
        escalating ? (
          <EscalateForm conv={conv} onDone={(c) => { setConv(c); setEscalating(false); }} onCancel={() => setEscalating(false)} />
        ) : (
          <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => setEscalating(true)} data-testid="wayfinder-escalate">
            <UserRound className="mr-2 h-4 w-4" aria-hidden />Ask a person
          </Button>
        )
      ) : null}
      <div className="space-y-1.5">
        <label htmlFor="wayfinder-q" className="text-sm font-medium">{conv ? 'Ask a follow-up' : 'What do you need help with?'}</label>
        <textarea
          id="wayfinder-q"
          value={q}
          maxLength={maxLen}
          rows={3}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }}
          placeholder="For example: how do I cancel my subscription?"
          className="w-full rounded-md border bg-background p-2.5 text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          data-testid="wayfinder-input"
        />
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground"><ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />Please do not type players' names, ages or health details.</p>
        <Button type="button" className="min-h-11 w-full sm:w-auto" disabled={busy || q.trim().length < 3} onClick={() => void send()} data-testid="wayfinder-send">
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}Send
        </Button>
        {error ? <p className="text-sm text-destructive" role="alert" data-testid="wayfinder-error">{error}</p> : null}
      </div>
    </div>
  );
}

function MessageRow({ m, onRate, onNavigate }: { m: SupportMessage; onRate: (m: SupportMessage, v: boolean) => void; onNavigate: () => void }) {
  const mine = m.author === 'user';
  const who = m.author === 'owner' ? 'CoachCompass team' : m.author === 'assistant' ? 'Assistant (AI)' : m.author === 'system' ? '' : 'You';
  return (
    <li className={`flex ${mine ? 'justify-end' : 'justify-start'}`} data-testid={`wayfinder-msg-${m.author}`}>
      <div className={`max-w-[92%] rounded-lg border p-2.5 ${mine ? 'bg-primary/10' : m.author === 'owner' ? 'border-green-600/40 bg-green-50 dark:bg-green-950/30' : m.author === 'system' ? 'bg-muted text-muted-foreground' : 'bg-background'}`}>
        {who ? <p className="mb-1 text-xs font-medium text-muted-foreground">{who}</p> : null}
        <SupportMarkdown text={m.body_md} onNavigate={onNavigate} />
        {m.citations?.length ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs" data-testid="wayfinder-sources">
            <span className="text-muted-foreground">Sources:</span>
            {m.citations.map((c) => (
              <Link key={c.slug} to={`/help/${c.slug}`} onClick={onNavigate} className="inline-flex min-h-8 items-center rounded-full border px-2 font-medium hover:bg-muted">{c.title}</Link>
            ))}
          </div>
        ) : null}
        {m.author === 'assistant' && m.ladder !== 'safeguarding' ? (
          <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
            <span className="mr-1">Was this helpful?</span>
            <Button type="button" size="icon" variant={m.helpful === true ? 'default' : 'ghost'} className="h-11 w-11" aria-pressed={m.helpful === true} aria-label="Yes, helpful" onClick={() => onRate(m, true)} data-testid={`wayfinder-yes-${m.id}`}><ThumbsUp className="h-4 w-4" /></Button>
            <Button type="button" size="icon" variant={m.helpful === false ? 'default' : 'ghost'} className="h-11 w-11" aria-pressed={m.helpful === false} aria-label="No, not helpful" onClick={() => onRate(m, false)} data-testid={`wayfinder-no-${m.id}`}><ThumbsDown className="h-4 w-4" /></Button>
          </div>
        ) : null}
      </div>
    </li>
  );
}

function EscalateForm({ conv, onDone, onCancel }: { conv: Conversation; onDone: (c: Conversation) => void; onCancel: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (note: string, files: File[]) => {
    setBusy(true); setError(null);
    try {
      const shots = files.length ? await uploadScreenshots(files) : [];
      onDone((await escalate(conv.id, note, shots)).conversation);
    } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong. Try again.'); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-2 rounded-md border p-3" data-testid="wayfinder-escalate-form">
      <p className="text-sm">A person from the CoachCompass team will read this conversation and reply here. Add anything that helps (optional), like a screenshot.</p>
      <ContextComposer id="wayfinder-escalate" label="Note for the team (optional)" placeholder="What did you try? What happened?" accept="image/*" maxFiles={3} maxBytes={MAX_SCREENSHOT_BYTES} rows={3} busy={busy}
        actions={(payload) => (
          <div className="flex gap-2">
            <Button type="button" className="min-h-11" disabled={busy} onClick={() => void submit(payload.text, payload.attachments.map((a) => a.file))} data-testid="wayfinder-escalate-send">
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserRound className="mr-2 h-4 w-4" />}Send to a person
            </Button>
            <Button type="button" variant="ghost" className="min-h-11" onClick={onCancel}>Cancel</Button>
          </div>
        )} />
      {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
    </div>
  );
}

export function GuidesPanel({ onNavigate }: { onNavigate?: () => void }) {
  const [q, setQ] = useState('');
  const [list, setList] = useState<ArticleCard[] | null>(null);
  const [article, setArticle] = useState<Article | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => { listArticles(q).then((r) => { setList(r.articles); setError(null); }).catch((e) => { setError(e.message); setList([]); }); }, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [q]);
  if (article) {
    return (
      <article className="space-y-3" data-testid="wayfinder-article">
        <Button type="button" variant="ghost" className="min-h-11 -ml-2" onClick={() => setArticle(null)}><ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden />All guides</Button>
        <h3 className="text-base font-semibold">{article.title}</h3>
        <SupportMarkdown text={article.body_md} onNavigate={onNavigate} />
        <Link to={`/help/${article.slug}`} onClick={onNavigate} className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline">Open as a full page</Link>
      </article>
    );
  }
  return (
    <div className="space-y-3" data-testid="wayfinder-guides">
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the guides" aria-label="Search the guides" className="h-11 text-base" data-testid="wayfinder-search" />
      {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
      {list === null ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading</p> : (
        <ul className="space-y-2">
          {list.map((a) => (
            <li key={a.slug}>
              <button type="button" onClick={() => getArticle(a.slug).then((r) => setArticle(r.article)).catch((e) => setError(e.message))}
                className="w-full rounded-md border p-2.5 text-left hover:bg-muted min-h-11" data-testid={`wayfinder-article-${a.slug}`}>
                <span className="block text-sm font-medium">{a.title}</span>
                <span className="block text-xs text-muted-foreground">{a.category} · {a.summary}</span>
              </button>
            </li>
          ))}
          {list.length === 0 && !error ? <li className="text-sm text-muted-foreground">No guide matches. Try the Ask tab.</li> : null}
        </ul>
      )}
    </div>
  );
}

function HistoryPanel({ items, onOpen, onNew, onDelete }: { items: Conversation[] | null; onOpen: (id: number) => void; onNew: () => void; onDelete: (id: number) => void }) {
  if (items === null) return <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading</p>;
  return (
    <div className="space-y-2" data-testid="wayfinder-history">
      <Button type="button" variant="outline" className="min-h-11 w-full" onClick={onNew}><Plus className="mr-1.5 h-4 w-4" aria-hidden />New question</Button>
      {items.length === 0 ? <p className="text-sm text-muted-foreground">No conversations yet. Ask your first question on the Ask tab.</p> : (
        <ul className="space-y-2">
          {items.map((c) => (
            <li key={c.id} className="flex items-start gap-1 rounded-md border" data-testid="wayfinder-history-row">
              <button type="button" className="min-h-11 min-w-0 flex-1 p-2.5 text-left hover:bg-muted" onClick={() => onOpen(c.id)}>
                <span className="block break-words text-sm font-medium">{c.title}</span>
                <span className={`mt-0.5 block text-xs ${c.status === 'owner_replied' ? 'font-medium text-green-700 dark:text-green-400' : 'text-muted-foreground'}`}>{c.status_label} · {shortDate(c.updated_at)}</span>
                {c.preview ? <span className="mt-0.5 block truncate text-xs text-muted-foreground">{c.preview}</span> : null}
              </button>
              <Button type="button" size="icon" variant="ghost" className="h-11 w-11 shrink-0" aria-label={`Delete conversation: ${c.title}`} onClick={() => { if (window.confirm('Delete this conversation? This cannot be undone.')) onDelete(c.id); }}><Trash2 className="h-4 w-4" /></Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default WayfinderLauncher;
