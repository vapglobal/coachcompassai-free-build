import { useState } from 'react';
import { FileText } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useCurrentTeam } from '@/hooks/useTeams';
import { callFn } from '@/lib/googleConnect';
import type { PracticePlan } from '@/lib/practicePlans';

/** Sends a saved practice plan to a Google Doc in the coach's own account (once per plan). */
export function GoogleDocsPlanButton({ plan, disabled }: { plan: PracticePlan; disabled?: boolean }) {
  const { currentTeam } = useCurrentTeam();
  const [busy, setBusy] = useState(false);
  const send = async () => {
    if (!currentTeam?.id) return;
    const win = window.open('', '_blank');
    setBusy(true);
    try {
      const title = plan.name.trim() || 'My practice plan';
      const lines = [
        ...plan.items.map((i, n) => `${n + 1}. ${i.name} - ${i.minutes} min`),
        ...(plan.notes ? ['', 'Notes:', plan.notes] : []),
      ];
      const r = await callFn<{ connected: boolean; url?: string; reused?: boolean; reconnectRequired?: boolean }>('google-docs-plan', { teamId: currentTeam.id, planId: plan.id, title, lines });
      if (!r.connected || !r.url) {
        win?.close();
        toast.error(r.reconnectRequired ? 'Your Google Docs access needs to be renewed in Settings > Account.' : 'Connect Google Docs in Settings > Account first.');
        return;
      }
      if (win) win.location.href = r.url;
      toast.success(r.reused ? 'Opened the Google Doc for this plan' : 'Practice plan sent to Google Docs');
    } catch (e) { win?.close(); toast.error(e instanceof Error ? e.message : 'Could not send to Google Docs'); }
    finally { setBusy(false); }
  };
  return (
    <Button type="button" variant="outline" className="h-11 gap-2" disabled={disabled || busy} onClick={send} data-testid="plan-google-docs">
      <FileText className="h-4 w-4" /> Google Doc
    </Button>
  );
}
