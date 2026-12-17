import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Bell, CalendarDays, Check, FileText, Mail, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useCurrentTeam } from '@/hooks/useTeams';
import { callFn, connectGoogle, GOOGLE_CONNECTORS, type GoogleConnectorId } from '@/lib/googleConnect';

interface Status { connections: Array<{ connector_id: string; reconnect_required: boolean }>; configured: Record<string, boolean> }
const ICON: Record<GoogleConnectorId, JSX.Element> = { google_mail: <Mail className="h-5 w-5" />, google_calendar: <CalendarDays className="h-5 w-5" />, google_docs: <FileText className="h-5 w-5" /> };

/** Settings > Account: this coach's own Gmail / Calendar / Docs, team sync and change alerts. */
export function ConnectedAccounts() {
  const qc = useQueryClient();
  const { currentTeam } = useCurrentTeam();
  const [busy, setBusy] = useState<string | null>(null);
  const status = useQuery({ queryKey: ['google-connect-status'], queryFn: () => callFn<Status>('google-connect', { action: 'status' }) });
  const alerts = useQuery({
    queryKey: ['sync-alerts', currentTeam?.id], enabled: !!currentTeam?.id,
    queryFn: async () => {
      const { data, error } = await supabase.from('sync_alerts').select('id, message, action_href, created_at, read_at')
        .eq('team_id', currentTeam!.id).is('read_at', null).order('created_at', { ascending: false }).limit(20);
      if (error) throw error;
      return data ?? [];
    },
  });

  const connect = async (id: GoogleConnectorId, label: string, again: boolean) => {
    setBusy(id);
    try { await connectGoogle(id); await qc.invalidateQueries({ queryKey: ['google-connect-status'] }); toast.success(`${again ? 'Reconnected' : 'Connected'} to ${label}`); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Could not connect'); }
    finally { setBusy(null); }
  };
  const disconnect = async (id: GoogleConnectorId, label: string) => {
    setBusy(id);
    try { await callFn('google-connect', { action: 'disconnect', connectorId: id }); await qc.invalidateQueries({ queryKey: ['google-connect-status'] }); toast.success(`${label} disconnected`); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Could not disconnect'); }
    finally { setBusy(null); }
  };
  const sync = async () => {
    if (!currentTeam?.id) return;
    setBusy('sync');
    try {
      const r = await callFn<{ results: Array<{ source: string; status: string; changes?: number }> }>('google-sync', { teamId: currentTeam.id });
      const ok = r.results.filter((x) => x.status === 'ok');
      toast.success(ok.length ? `Synced: ${ok.map((x) => `${x.changes ?? 0} ${x.source === 'gmail' ? 'email' : 'calendar'} change${x.changes === 1 ? '' : 's'}`).join(', ')}` : 'Nothing connected to sync yet');
      await qc.invalidateQueries({ queryKey: ['sync-alerts'] });
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Sync failed'); }
    finally { setBusy(null); }
  };
  const markRead = async (id: string) => {
    await supabase.from('sync_alerts').update({ read_at: new Date().toISOString() }).eq('id', id);
    await qc.invalidateQueries({ queryKey: ['sync-alerts'] });
  };

  const s = status.data;
  return (
    <section aria-labelledby="connected-heading" className="space-y-3 rounded-xl border p-4" data-testid="connected-accounts">
      <div>
        <h3 id="connected-heading" className="text-lg font-bold">Connected accounts</h3>
        <p className="text-sm leading-tight text-muted-foreground">Sign in once with your own Google account. Only you see what syncs, and only mail and events about {currentTeam?.name ?? 'your team'}.</p>
      </div>
      {status.isError && <p className="text-sm text-destructive">Could not load connections: {(status.error as Error).message}</p>}
      <ul className="space-y-2">
        {GOOGLE_CONNECTORS.map((c) => {
          const conn = s?.connections.find((x) => x.connector_id === c.id);
          const configured = s?.configured[c.id] ?? false;
          return (
            <li key={c.id} className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
              <span className="text-primary">{ICON[c.id]}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-tight">{c.label} {conn && !conn.reconnect_required && <Badge variant="secondary" className="ml-1 gap-1"><Check className="h-3 w-3" /> Connected</Badge>}</p>
                <p className="text-sm leading-tight text-muted-foreground">
                  {conn?.reconnect_required ? `Your ${c.label} access needs to be renewed.` : !configured && s ? 'Not available yet: the app owner still has to finish Google setup.' : c.what}
                </p>
              </div>
              {conn ? (
                <div className="flex gap-2">
                  {conn.reconnect_required && <Button size="sm" className="min-h-11" disabled={!!busy} onClick={() => connect(c.id, c.label, true)}>Reconnect {c.label}</Button>}
                  <Button size="sm" variant="outline" className="min-h-11" disabled={!!busy} onClick={() => disconnect(c.id, c.label)}>Disconnect</Button>
                </div>
              ) : (
                <Button size="sm" className="min-h-11" disabled={!!busy || !configured} onClick={() => connect(c.id, c.label, false)}>Connect</Button>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" className="min-h-11 gap-2" disabled={!!busy || !currentTeam} onClick={sync}><RefreshCw className={busy === 'sync' ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} /> Sync now</Button>
        <p className="text-xs leading-tight text-muted-foreground">Only new or changed items are fetched; repeats are skipped.</p>
      </div>
      {(alerts.data?.length ?? 0) > 0 && (
        <div className="space-y-2" aria-label="Changes">
          <h4 className="flex items-center gap-2 text-sm font-bold"><Bell className="h-4 w-4" /> Changes for {currentTeam?.name}</h4>
          {alerts.data!.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/40 bg-primary/5 p-2">
              <p className="min-w-0 flex-1 text-sm leading-tight">{a.message}</p>
              {a.action_href && <Button size="sm" variant="outline" className="min-h-11" asChild><a href={a.action_href} target={a.action_href.startsWith('http') ? '_blank' : undefined} rel="noreferrer">Open</a></Button>}
              <Button size="sm" variant="ghost" className="min-h-11" onClick={() => markRead(a.id)}>Got it</Button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
