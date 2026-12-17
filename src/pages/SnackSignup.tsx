import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Apple, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BrandLogo } from '@/components/BrandLogo';
import { CommsError, snackSignupByLink, snackSlots, unsubscribeByLink, type SnackSlot } from '@/lib/commsApi';

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto max-w-md space-y-5">
        <BrandLogo />
        {children}
        <p className="pt-6 text-xs text-muted-foreground">A CoachCompass product, powered by EngineWare. Questions? <a className="underline" href="mailto:support@engineware.ai">support@engineware.ai</a></p>
      </div>
    </main>
  );
}

/** Public page from the team email: pick a snack day. No account needed; the link is signed and expires. */
export default function SnackSignup() {
  const { token = '' } = useParams();
  const [team, setTeam] = useState('');
  const [slots, setSlots] = useState<SnackSlot[]>([]);
  const [name, setName] = useState('');
  const [pick, setPick] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    snackSlots(token).then((r) => { setTeam(r.team_name); setSlots(r.slots); setName(r.name); })
      .catch((e) => setError(e instanceof CommsError ? e.message : 'This link did not load. Try again.'));
  }, [token]);

  const submit = async () => {
    setBusy(true);
    try { setDone((await snackSignupByLink(token, { event_id: pick, name })).message); }
    catch (e) { setError(e instanceof CommsError ? e.message : 'Could not sign up. Try again.'); }
    finally { setBusy(false); }
  };

  return (
    <Shell>
      <h1 className="flex items-center gap-2 text-2xl font-bold"><Apple className="h-6 w-6" /> Snack sign-up{team ? `: ${team}` : ''}</h1>
      {error && <p className="rounded-md border border-destructive/50 p-3 text-sm text-destructive" role="alert">{error}</p>}
      {done ? (
        <p className="flex items-start gap-2 rounded-md border p-3" data-testid="snack-done"><CheckCircle2 className="h-5 w-5 text-green-600" /> {done} We will remind you the day before.</p>
      ) : slots.length > 0 && (
        <>
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-medium">Pick a day</legend>
            {slots.map((s) => (
              <label key={s.event_id} className={`flex min-h-[52px] items-center justify-between gap-2 rounded-md border p-3 text-sm ${s.taken_by ? 'opacity-60' : ''}`}>
                <span className="flex items-center gap-2">
                  <input type="radio" name="slot" className="h-5 w-5" disabled={!!s.taken_by} checked={pick === s.event_id} onChange={() => setPick(s.event_id)} />
                  {s.label}
                </span>
                {s.taken_by && <span className="text-xs">Taken by {s.taken_by}</span>}
              </label>
            ))}
          </fieldset>
          <div>
            <label htmlFor="snack-name" className="mb-1 block text-sm font-medium">Your name</label>
            <Input id="snack-name" value={name} onChange={(e) => setName(e.target.value)} className="h-[44px] text-base" autoComplete="name" />
            <p className="mt-1 text-xs text-muted-foreground">Other parents see your first name and last initial.</p>
          </div>
          <Button type="button" className="h-[44px] w-full" disabled={!pick || name.trim().length < 2 || busy} onClick={() => void submit()} data-testid="snack-submit">Sign me up</Button>
        </>
      )}
    </Shell>
  );
}

/** Public page from the email footer: stop this team's emails to this address. */
export function Unsubscribe() {
  const { token = '' } = useParams();
  const [state, setState] = useState<'ask' | 'done' | 'error'>('ask');
  const [msg, setMsg] = useState('');
  const go = async () => {
    try { setMsg((await unsubscribeByLink(token)).message); setState('done'); }
    catch (e) { setMsg(e instanceof CommsError ? e.message : 'Could not unsubscribe. Email support@engineware.ai.'); setState('error'); }
  };
  return (
    <Shell>
      <h1 className="text-2xl font-bold">Unsubscribe</h1>
      {state === 'ask' && (
        <>
          <p>Stop getting this team's emails from CoachCompass? Push notifications in the app are set in the app.</p>
          <Button type="button" className="h-[44px] w-full" onClick={() => void go()} data-testid="unsub-confirm">Unsubscribe</Button>
        </>
      )}
      {state !== 'ask' && <p className={state === 'error' ? 'text-destructive' : ''} role="status" data-testid="unsub-result">{msg}</p>}
    </Shell>
  );
}
