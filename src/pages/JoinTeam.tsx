import { useEffect, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { safeDestination } from '@/lib/authDestination';
import { Header } from '@/components/Header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { fetchJoinPreview, requestToJoin, type JoinPreview } from '@/hooks/useTeamMembership';
import { trackEvent } from '@/lib/analytics';
import { attributionEventFields } from '@/lib/attribution';
import { isValidJoinCode, normalizeJoinCode, REQUESTABLE_ROLE_HELP, REQUESTABLE_ROLES } from '@/lib/teamAccess';
import { ROLE_LABELS } from '@/types';

/**
 * /join/:code - a family member, volunteer or athlete opens the team link, picks a role and sends a request.
 * The team owner approves it on /team/members; nothing is granted until then.
 */
export default function JoinTeam() {
  const { code: raw = '' } = useParams();
  const code = normalizeJoinCode(raw);
  const [params] = useSearchParams();
  const destination = safeDestination(params.get('next'));
  const joinPath = `/join/${code}` + (destination ? `?next=${encodeURIComponent(destination)}` : '');
  const { user, isLoading } = useAuth();
  const [team, setTeam] = useState<JoinPreview | null | undefined>(undefined);
  const [role, setRole] = useState<string>('parent');
  const [message, setMessage] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user || !isValidJoinCode(code)) { setTeam(null); return; }
    let live = true;
    fetchJoinPreview(code).then((t) => { if (live) setTeam(t); }).catch(() => { if (live) setTeam(null); });
    return () => { live = false; };
  }, [user, code]);

  if (isLoading) return <div className="min-h-screen bg-background" />;
  if (!user) return <Navigate to={`/auth?next=${encodeURIComponent(joinPath)}`} replace />;

  const send = async () => {
    setState('sending');
    setError('');
    try {
      await requestToJoin(code, role, message);
      setState('sent');
      // GA4's own "joined a group" event, tagged with the link or QR code that brought them. No team code is sent.
      trackEvent('join_group', { requested_role: role, ...attributionEventFields() });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send the request');
      setState('error');
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container max-w-lg py-8">
        <Card>
          {team === undefined && <CardHeader><CardTitle>Looking up the team...</CardTitle></CardHeader>}

          {team === null && (
            <>
              <CardHeader>
                <CardTitle>That team code does not work</CardTitle>
                <CardDescription>The code may have a typo, or the team stopped accepting requests. Ask the team owner for a new link.</CardDescription>
              </CardHeader>
              <CardContent><Button asChild className="min-h-11"><Link to="/team/members">Back to my teams</Link></Button></CardContent>
            </>
          )}

          {team && state !== 'sent' && (
            <>
              <CardHeader>
                <CardTitle>Join {team.name}</CardTitle>
                <CardDescription>Pick how you will be part of the team. The team owner approves every request.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <fieldset className="space-y-2">
                  <legend className="mb-1 text-sm font-medium">I am joining as</legend>
                  {REQUESTABLE_ROLES.map((r) => (
                    <label key={r} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md border p-3 has-[:checked]:border-primary">
                      <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="mt-1 h-4 w-4" />
                      <span><span className="block font-semibold">{ROLE_LABELS[r]}</span><span className="block text-sm text-muted-foreground">{REQUESTABLE_ROLE_HELP[r]}</span></span>
                    </label>
                  ))}
                </fieldset>
                <div className="space-y-1">
                  <Label htmlFor="join-message">Message to the owner (optional)</Label>
                  <Textarea id="join-message" maxLength={300} value={message} onChange={(e) => setMessage(e.target.value)} className="text-base" />
                </div>
                {state === 'error' && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <Button className="min-h-11 w-full" disabled={state === 'sending'} onClick={send}>Send request</Button>
              </CardContent>
            </>
          )}

          {team && state === 'sent' && (
            <>
              <CardHeader>
                <CardTitle>Request sent</CardTitle>
                <CardDescription>The owner of {team.name} will review it. You will see the team here once it is approved.</CardDescription>
              </CardHeader>
              <CardContent><Button asChild className="min-h-11"><Link to={destination || "/"}>{destination ? "Return to shared media" : "Go to my dashboard"}</Link></Button></CardContent>
            </>
          )}
        </Card>
      </main>
    </div>
  );
}
