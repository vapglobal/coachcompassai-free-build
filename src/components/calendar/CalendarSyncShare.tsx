import { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Calendar, Share2, Download, Copy, Check } from 'lucide-react';
import { SeasonCalendarEvent } from '@/hooks/useSeasonCalendar';
import { publicOrigin } from '@/lib/publicOrigin';
import { buildIcs } from '@/lib/calendar/ics';
import { CalendarSubscribe } from './CalendarSubscribe';

interface CalendarSyncShareProps {
  events: SeasonCalendarEvent[];
  teamName?: string;
  seasonName?: string;
  teamId?: string;
  leagueSeasonId?: string;
}

export function CalendarSyncShare({ events, teamName = 'Team', seasonName = 'Season', teamId, leagueSeasonId }: CalendarSyncShareProps) {
  const [showDialog, setShowDialog] = useState(false);
  const [copied, setCopied] = useState(false);

  // One-time snapshot of the schedule as a .ics file (a subscription stays up to date on its own).
  const downloadICS = useCallback(() => {
    const ics = buildIcs({ calName: `${teamName} - ${seasonName}`, events });
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${teamName.replace(/\s+/g, '_')}_schedule.ics`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Calendar file downloaded');
  }, [events, teamName, seasonName]);

  const shareUrl = `${publicOrigin()}/calendar?team=${encodeURIComponent(teamName)}`;

  const copyShareLink = useCallback(() => {
    void navigator.clipboard?.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success('Link copied!');
  }, [shareUrl]);

  const shareLink = useCallback(async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: `${teamName} schedule`, url: shareUrl });
      } catch { /* user dismissed the share sheet */ }
      return;
    }
    copyShareLink();
  }, [teamName, shareUrl, copyShareLink]);

  return (
    <>
      <Button variant="outline" size="sm" className="h-[44px] gap-2" onClick={() => setShowDialog(true)} data-testid="calendar-sync-share">
        <Share2 className="w-4 h-4" />
        Sync & Share
      </Button>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              Sync & Share Calendar
            </DialogTitle>
            <DialogDescription>
              Put the team schedule on your phone and share it with parents
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="sync" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="sync" className="min-h-[44px] gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Subscribe
              </TabsTrigger>
              <TabsTrigger value="share" className="min-h-[44px] gap-1">
                <Share2 className="w-3.5 h-3.5" />
                Share
              </TabsTrigger>
            </TabsList>

            <TabsContent value="sync" className="space-y-4 mt-4">
              <CalendarSubscribe teamId={teamId} leagueSeasonId={leagueSeasonId} teamName={teamName} />
              <Button variant="outline" className="h-[44px] w-full gap-2" onClick={downloadICS} data-testid="download-ics">
                <Download className="w-4 h-4" />
                Download .ics file (one-time copy)
              </Button>
            </TabsContent>

            <TabsContent value="share" className="space-y-4 mt-4">
              <p className="text-sm text-muted-foreground">Share the schedule page with parents and fans</p>
              <Card>
                <CardContent className="pt-4 space-y-2">
                  <Label className="text-xs font-medium">Share Link</Label>
                  <div className="flex gap-2">
                    <Input readOnly value={shareUrl} className="h-[44px] text-base md:text-xs" />
                    <Button variant="outline" size="icon" className="h-[44px] w-[44px]" onClick={copyShareLink} aria-label="Copy share link">
                      {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    </Button>
                  </div>
                </CardContent>
              </Card>
              <Button variant="outline" className="h-[44px] w-full gap-2" onClick={shareLink}>
                <Share2 className="w-4 h-4" />
                Share schedule link
              </Button>
            </TabsContent>
          </Tabs>

          <DialogFooter>
            <Button variant="outline" className="h-[44px]" onClick={() => setShowDialog(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
