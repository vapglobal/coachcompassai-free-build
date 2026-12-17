import { useCallback, useEffect, useState } from 'react';
import { Bug, CheckCircle2, HelpCircle, Lightbulb, Loader2, Send, Sparkles, ThumbsUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ContextComposer } from '@/components/shared/ContextComposer';
import {
  captureContext, createFeedback, FeedbackError, KIND_LABEL, listMine, MAX_SCREENSHOT_BYTES, MAX_SCREENSHOTS,
  uploadScreenshots, voteFeedback, type FeedbackItem, type FeedbackKind, type FeedbackStatus,
} from '@/lib/feedbackApi';

const KINDS: { id: FeedbackKind; icon: typeof Lightbulb; hint: string }[] = [
  { id: 'idea', icon: Lightbulb, hint: 'Something the app should do' },
  { id: 'bug', icon: Bug, hint: 'Something is broken' },
  { id: 'question', icon: HelpCircle, hint: 'How do I...' },
  { id: 'praise', icon: Sparkles, hint: 'Something you like' },
];

export const STATUS_TONE: Record<FeedbackStatus, string> = {
  new: 'bg-muted text-foreground',
  planned: 'bg-blue-100 text-blue-900 dark:bg-blue-900/40 dark:text-blue-100',
  in_progress: 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100',
  shipped: 'bg-green-100 text-green-900 dark:bg-green-900/40 dark:text-green-100',
  wont_do: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
};

const shortDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

export interface FeedbackSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  signedIn: boolean;
  teamId: string | null;
  plan?: string | null;
  initialKind?: FeedbackKind;
}

/** The feedback form + My requests without a sheet around it: used by FeedbackSheet and by the Help launcher's Requests tab. */
export function FeedbackPanel({ open, signedIn, teamId, plan, initialKind = 'idea' }: Omit<FeedbackSheetProps, 'onOpenChange'>) {
  const [tab, setTab] = useState<'send' | 'mine'>('send');
  const [kind, setKind] = useState<FeedbackKind>(initialKind);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [mine, setMine] = useState<FeedbackItem[] | null>(null);
  const [team, setTeam] = useState<FeedbackItem[]>([]);
  const [listError, setListError] = useState<string | null>(null);
  const [voting, setVoting] = useState<number | null>(null);

  useEffect(() => { if (open) setKind(initialKind); }, [open, initialKind]);

  const load = useCallback(async () => {
    setListError(null);
    try {
      const r = await listMine(teamId);
      setMine(r.mine);
      setTeam(r.team);
    } catch (e) {
      setListError(e instanceof Error ? e.message : String(e));
      setMine([]);
    }
  }, [teamId]);

  useEffect(() => { if (open && signedIn && tab === 'mine') void load(); }, [open, signedIn, tab, load]);

  const ctx = captureContext(teamId, plan);

  const submit = async (details: string, files: File[], reset: () => void) => {
    setError(null); setNotice(null);
    if (title.trim().length < 3) { setError('Add a short title (at least 3 characters).'); return; }
    setBusy(true);
    try {
      const screenshots = files.length ? await uploadScreenshots(files) : [];
      const r = await createFeedback({ kind, title: title.trim(), details, screenshots, context: captureContext(teamId, plan) });
      reset();
      setTitle('');
      setNotice(r.duplicate_of
        ? `Thanks. Someone on your team already asked for "${r.duplicate_of.title}", so we added your vote to it (#${r.duplicate_of.id}).`
        : `Thanks. Request #${r.item.id} is in. You can follow it under My requests.`);
      setMine(null);
    } catch (e) {
      setError(e instanceof FeedbackError || e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const vote = async (it: FeedbackItem) => {
    setVoting(it.id);
    try {
      const r = await voteFeedback(it.id, !it.voted);
      setTeam((cur) => cur.map((x) => (x.id === it.id ? { ...x, ...r.item, mine: false } : x)));
    } catch (e) {
      setListError(e instanceof Error ? e.message : String(e));
    } finally {
      setVoting(null);
    }
  };

  return (
    <>
        {!signedIn ? (
          <p className="rounded-md border p-3 text-sm" data-testid="feedback-signin">
            Sign in to your CoachCompass account to send feedback and see your requests.
          </p>
        ) : (
          <Tabs value={tab} onValueChange={(v) => setTab(v as 'send' | 'mine')} className="flex flex-col gap-3">
            <TabsList className="grid h-auto w-full grid-cols-2">
              <TabsTrigger value="send" className="min-h-11" data-testid="feedback-tab-send">Send</TabsTrigger>
              <TabsTrigger value="mine" className="min-h-11" data-testid="feedback-tab-mine">My requests</TabsTrigger>
            </TabsList>

            <TabsContent value="send" className="mt-0 space-y-3">
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium">Type</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Type">
                  {KINDS.map(({ id, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={kind === id}

                      onClick={() => setKind(id)}
                      data-testid={`feedback-kind-${id}`}
                      className={`flex min-h-11 items-center justify-center gap-1.5 rounded-md border px-2 text-sm font-medium ${kind === id ? 'border-primary bg-primary text-primary-foreground' : 'bg-background hover:bg-muted'}`}
                    >
                      <Icon className="h-4 w-4" aria-hidden />{KIND_LABEL[id]}
                    </button>
                  ))}
                </div>
              </fieldset>
              <div className="space-y-1.5">
                <label htmlFor="feedback-title" className="text-sm font-medium">Title</label>
                <Input
                  id="feedback-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={140}
                  placeholder={kind === 'bug' ? 'What broke, in a few words' : 'In a few words'}
                  className="h-11 text-base"
                  data-testid="feedback-title"
                />
              </div>
              <ContextComposer
                id="feedback"
                label="Details"
                placeholder={kind === 'bug' ? 'What did you do, what did you expect, what happened?' : 'Tell us more (optional)'}
                accept="image/*"
                maxFiles={MAX_SCREENSHOTS}
                maxBytes={MAX_SCREENSHOT_BYTES}
                busy={busy}
                actions={(payload, reset) => (
                  <Button
                    type="button"
                    className="min-h-11"
                    disabled={busy || title.trim().length < 3}
                    onClick={() => void submit(payload.text, payload.attachments.map((a) => a.file), reset)}
                    data-testid="feedback-send"
                  >
                    {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}Send
                  </Button>
                )}
              />
              {error ? <p className="text-sm text-destructive" role="alert" data-testid="feedback-error">{error}</p> : null}
              {notice ? (
                <p className="flex items-start gap-2 rounded-md border border-green-600/40 bg-green-50 p-2 text-sm text-green-900 dark:bg-green-950/40 dark:text-green-100" role="status" data-testid="feedback-notice">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{notice}
                </p>
              ) : null}
              <details className="text-xs text-muted-foreground" data-testid="feedback-context">
                <summary className="flex min-h-11 cursor-pointer items-center">Sent with it so we can see what you saw</summary>
                <ul className="space-y-0.5 pb-2">
                  <li>Page: {ctx.page || 'unknown'}</li>
                  <li>App version: {ctx.app_version} ({ctx.build_sha})</li>
                  <li>Platform: {ctx.platform}, screen {ctx.screen}</li>
                  <li>Team: {ctx.team_id || 'none'}</li>
                  <li>Plan: {ctx.plan || 'unknown'}</li>
                </ul>
              </details>
            </TabsContent>

            <TabsContent value="mine" className="mt-0 space-y-4">
              {listError ? <p className="text-sm text-destructive" role="alert">{listError}</p> : null}
              {mine === null ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading your requests</p>
              ) : (
                <>
                  <section aria-labelledby="feedback-mine-h">
                    <h3 id="feedback-mine-h" className="mb-2 text-sm font-semibold">Yours</h3>
                    {mine.length === 0 ? <p className="text-sm text-muted-foreground">Nothing yet. Send your first idea on the Send tab.</p> : (
                      <ul className="space-y-2" data-testid="feedback-mine-list">
                        {mine.map((it) => <FeedbackRow key={it.id} item={it} />)}
                      </ul>
                    )}
                  </section>
                  {team.length ? (
                    <section aria-labelledby="feedback-team-h">
                      <h3 id="feedback-team-h" className="mb-2 text-sm font-semibold">From your team: +1 what you want too</h3>
                      <ul className="space-y-2" data-testid="feedback-team-list">
                        {team.map((it) => (
                          <FeedbackRow key={it.id} item={it}>
                            <Button
                              type="button"
                              variant={it.voted ? 'default' : 'outline'}
                              className="min-h-11 min-w-11 shrink-0"
                              aria-pressed={it.voted}
                              aria-label={`${it.voted ? 'Remove your vote from' : 'Vote for'} ${it.title}`}
                              disabled={voting === it.id}
                              onClick={() => void vote(it)}
                              data-testid={`feedback-vote-${it.id}`}
                            >
                              <ThumbsUp className="mr-1.5 h-4 w-4" aria-hidden />{it.votes}
                            </Button>
                          </FeedbackRow>
                        ))}
                      </ul>
                    </section>
                  ) : null}
                </>
              )}
            </TabsContent>
          </Tabs>
        )}
    </>
  );
}

export function FeedbackSheet({ open, onOpenChange, ...rest }: FeedbackSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-3 overflow-y-auto p-4 sm:max-w-lg" data-testid="feedback-sheet">
        <SheetHeader className="pr-8 text-left">
          <SheetTitle>Feature requests &amp; feedback</SheetTitle>
          <SheetDescription>Tell us what to build or fix. It goes straight to the CoachCompass team, and you can follow it here.</SheetDescription>
        </SheetHeader>
        <FeedbackPanel open={open} {...rest} />
      </SheetContent>
    </Sheet>
  );
}

function FeedbackRow({ item, children }: { item: FeedbackItem; children?: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2 rounded-md border p-2.5" data-testid="feedback-row">
      <div className="min-w-0 flex-1">
        <p className="break-words text-sm font-medium">{item.title}</p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <Badge variant="outline">{KIND_LABEL[item.kind]}</Badge>
          <span className={`rounded px-1.5 py-0.5 font-medium ${STATUS_TONE[item.status]}`} data-testid="feedback-status">{item.status_label}</span>
          <span>#{item.id}</span>
          <span>{shortDate(item.created_at)}</span>
          {item.duplicate_of ? <span>added to #{item.duplicate_of}</span> : <span>{item.votes} vote{item.votes === 1 ? '' : 's'}</span>}
        </div>
      </div>
      {children}
    </li>
  );
}

export default FeedbackSheet;
