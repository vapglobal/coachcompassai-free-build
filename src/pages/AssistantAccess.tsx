import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import type { OAuthGrant } from '@supabase/auth-js';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Header } from '@/components/Header';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { ArrowLeft, Bot, RefreshCw } from 'lucide-react';

export default function AssistantAccess() {
  const { user, isLoading } = useAuth();
  const [grants, setGrants] = useState<OAuthGrant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<OAuthGrant | null>(null);
  const [revoking, setRevoking] = useState(false);
  const userId = user?.id;

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const { data, error: requestError } = await supabase.auth.oauth.listGrants();
      if (requestError) throw requestError;
      setGrants(Array.isArray(data) ? data : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load connected assistants.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (userId) void load();
    else { setGrants([]); setLoading(false); }
  }, [userId]);

  async function revoke() {
    if (!selected) return;
    setRevoking(true);
    setError(null);
    try {
      const { error: requestError } = await supabase.auth.oauth.revokeGrant({ clientId: selected.client.id });
      if (requestError) throw requestError;
      setGrants(current => current.filter(grant => grant.client.id !== selected.client.id));
      setSelected(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not revoke access. Please try again.');
    } finally {
      setRevoking(false);
    }
  }

  if (isLoading) return <div className="min-h-screen bg-background" />;
  if (!user) return <Navigate to="/auth?next=%2Fassistant-access" replace />;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />
      <main className="container max-w-3xl space-y-6 py-8">
        <Button variant="ghost" size="sm" asChild><Link to="/"><ArrowLeft className="mr-2 h-4 w-4" />Back</Link></Button>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold leading-tight">Connected AI assistants</h1>
            <p className="mt-2 text-sm text-muted-foreground leading-tight">Review and remove assistants you have allowed to read your teams, rosters and schedules.</p>
            <p className="mt-2 text-sm leading-tight" data-testid="assistant-access-explainer">A connected AI assistant is an AI app, such as ChatGPT or Claude, that you allowed to read your team data; to cut off access, tap Revoke access next to it below.</p>
          </div>
          <Button variant="outline" size="icon" onClick={() => void load()} disabled={loading} title="Refresh connected assistants" aria-label="Refresh connected assistants"><RefreshCw className="h-4 w-4" /></Button>
        </div>
        {error && <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive leading-tight">{error}</p>}
        {loading ? <p role="status" className="text-muted-foreground">Loading connections…</p> : grants.length === 0 ? (
          <p className="border-t border-border py-6 text-muted-foreground">No AI assistants are connected to this account.</p>
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {grants.map(grant => (
              <li key={grant.client.id} className="flex flex-wrap items-center justify-between gap-4 py-5">
                <div className="flex min-w-0 items-start gap-3">
                  <Bot className="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  <div className="min-w-0">
                    <h2 className="font-semibold leading-tight">{grant.client.name || 'Unnamed assistant'}</h2>
                    <p className="mt-1 text-sm text-muted-foreground leading-tight">Connected {new Date(grant.granted_at).toLocaleDateString()}</p>
                    {grant.client.uri && <p className="break-all text-xs text-muted-foreground">{grant.client.uri}</p>}
                  </div>
                </div>
                <Button variant="outline" onClick={() => setSelected(grant)} aria-label={`Revoke ${grant.client.name || 'assistant'} access`}>Revoke access</Button>
              </li>
            ))}
          </ul>
        )}
      </main>
      <AlertDialog open={Boolean(selected)} onOpenChange={open => { if (!open && !revoking) setSelected(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Revoke {selected?.client.name || 'assistant'} access?</AlertDialogTitle><AlertDialogDescription>This assistant will no longer be able to read your CoachCompass data. You can reconnect it later by approving a new request.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel disabled={revoking}>Cancel</AlertDialogCancel><AlertDialogAction disabled={revoking} onClick={event => { event.preventDefault(); void revoke(); }}>Revoke access</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}