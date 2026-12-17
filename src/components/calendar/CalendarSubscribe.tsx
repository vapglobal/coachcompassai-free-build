import { useState } from 'react';
import { Check, Copy, ExternalLink, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { feedUrl, useCalendarFeed } from '@/hooks/useCalendarFeed';
import { googleSubscribeUrl, outlookSubscribeUrl, webcalUrl } from '@/lib/calendar/ics';

interface CalendarSubscribeProps {
  teamId?: string;
  leagueSeasonId?: string;
  teamName: string;
}

/**
 * Live subscription for the team calendar. One feed URL, three ways in: Apple (webcal://), Google
 * "add by URL" and Outlook "subscribe from web". Calendar apps refresh subscribed feeds on their own
 * schedule (about every few hours), so new games and practices appear without re-sending anything.
 */
export function CalendarSubscribe({ teamId, leagueSeasonId, teamName }: CalendarSubscribeProps) {
  const { state, busy, create, rotate } = useCalendarFeed(teamId, leagueSeasonId, `${teamName} calendar`);
  const [copied, setCopied] = useState(false);

  if (state.status === 'loading') return <p className="text-sm text-muted-foreground">Checking your calendar feed...</p>;
  if (state.status === 'unavailable') {
    return <p className="text-sm text-muted-foreground" data-testid="feed-unavailable">{state.reason} You can still download the .ics file.</p>;
  }
  if (state.status === 'none') {
    return (
      <div className="space-y-2" data-testid="feed-create">
        <p className="text-sm text-muted-foreground">Make one link that Google, Outlook and Apple calendars can follow. New games and practices show up on their own.</p>
        <Button type="button" className="h-[44px]" disabled={busy} onClick={() => void create()}>Create subscription link</Button>
      </div>
    );
  }

  const url = feedUrl(state.token);
  const name = `${teamName} calendar`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); toast.success('Subscription link copied'); }
    catch { toast.error('Copy failed: select the link and copy it.'); }
  };

  return (
    <div className="space-y-3" data-testid="calendar-subscribe">
      <div>
        <Label htmlFor="feed-url" className="text-xs font-medium">Subscribe in Google, Outlook or Apple Calendar</Label>
        <div className="mt-1 flex gap-2">
          <Input id="feed-url" readOnly value={url} className="h-[44px] font-mono text-base md:text-xs" onFocus={(e) => e.currentTarget.select()} data-testid="feed-url" />
          <Button type="button" variant="outline" size="icon" className="h-[44px] w-[44px] shrink-0" onClick={() => void copy()} aria-label="Copy subscription link">
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          </Button>
        </div>
        {state.demo && <p className="mt-1 text-xs text-muted-foreground">Demo link: it serves a sample team calendar.</p>}
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <Button asChild variant="outline" className="h-[44px] justify-start gap-2">
          <a href={webcalUrl(url)} data-testid="subscribe-apple">Apple Calendar</a>
        </Button>
        <Button asChild variant="outline" className="h-[44px] justify-start gap-2">
          <a href={googleSubscribeUrl(url)} target="_blank" rel="noopener noreferrer" data-testid="subscribe-google">Google Calendar <ExternalLink className="h-3.5 w-3.5" /></a>
        </Button>
        <Button asChild variant="outline" className="h-[44px] justify-start gap-2">
          <a href={outlookSubscribeUrl(url, name)} target="_blank" rel="noopener noreferrer" data-testid="subscribe-outlook">Outlook <ExternalLink className="h-3.5 w-3.5" /></a>
        </Button>
      </div>
      <div className="space-y-1 text-xs text-muted-foreground">
        <Button asChild variant="outline" className="h-[44px] w-full justify-start">
          <a href={outlookSubscribeUrl(url, name, true)} target="_blank" rel="noopener noreferrer" data-testid="subscribe-outlook-work">Work or school account: Microsoft 365</a>
        </Button>
        <p>Anyone with this link can see the schedule, so share it only with your team.</p>
      </div>

      {!state.demo && (
        <Button type="button" variant="ghost" className="h-[44px] gap-1 text-xs" disabled={busy} onClick={() => { if (confirm('Rotate the link? Calendars using the old link stop updating.')) void rotate(); }}>
          <RefreshCw className="h-3.5 w-3.5" /> Make a new link (stops the old one)
        </Button>
      )}
    </div>
  );
}
