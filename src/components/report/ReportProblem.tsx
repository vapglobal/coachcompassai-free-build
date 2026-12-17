import { useState } from 'react';
import { Flag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { isDemoMode } from '@/lib/demoTeam';
import { REPORT_REASONS, reportEmailLink, sendReport, type ReportReason, type ReportTarget } from '@/lib/contentReports';

/** Report a problem with team content (App Store guideline 1.2). Pass the item, or nothing for a general report. */
export function ReportProblem({ target = { contentType: 'general' } }: { target?: ReportTarget }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | ''>('');
  const [details, setDetails] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const demo = isDemoMode();

  const change = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setReason('');
      setDetails('');
      setState('idle');
    }
  };

  const send = async () => {
    if (!user || !reason) return;
    setState('sending');
    setState((await sendReport(user.id, target, reason, details)) ? 'sent' : 'failed');
  };

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        <Button variant="ghost" className="min-h-11 gap-2 text-muted-foreground">
          <Flag className="h-4 w-4" aria-hidden /> Report a problem
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Report a problem</DialogTitle>
          <DialogDescription>Tell us what is wrong. We review reports and remove content that breaks our rules.</DialogDescription>
        </DialogHeader>
        {demo || !user ? (
          <p className="text-sm text-muted-foreground">Demo mode sends nothing, so reports are off here. Sign in to report a problem.</p>
        ) : state === 'sent' ? (
          <p role="status" className="text-sm">Thank you. Your report was sent and we will review it.</p>
        ) : (
          <div className="space-y-4">
            <RadioGroup value={reason} onValueChange={(v) => setReason(v as ReportReason)} aria-label="What is wrong">
              {REPORT_REASONS.map((r) => (
                <Label key={r.value} className="flex min-h-11 cursor-pointer items-center gap-3 font-normal">
                  <RadioGroupItem value={r.value} />
                  {r.label}
                </Label>
              ))}
            </RadioGroup>
            <div className="space-y-2">
              <Label htmlFor="report-details">Anything else? (optional)</Label>
              <Textarea id="report-details" value={details} maxLength={2000} onChange={(e) => setDetails(e.target.value)} className="text-base" />
            </div>
            {state === 'failed' && (
              <p role="alert" className="text-sm text-destructive">
                The report could not be sent. Please{' '}
                <a className="underline" href={reportEmailLink(target, reason, details)}>email it to us instead</a>.
              </p>
            )}
            <Button className="min-h-11 w-full" disabled={!reason || state === 'sending'} onClick={send}>
              {state === 'sending' ? 'Sending...' : 'Send report'}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
