import React, { useRef, useState, useCallback } from 'react';
import { Camera, Upload, Link2, FolderOpen, Loader2, Sparkles, Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useMediaItems } from '@/hooks/useMediaItems';
import { useMediaAI } from '@/hooks/useMediaAI';
import { useCurrentTeam } from '@/hooks/useTeams';
import { useMarinHeatSchedule } from '@/hooks/useMarinHeatSchedule';
import { useSeasonCalendar } from '@/hooks/useSeasonCalendar';
import { MARIN_HEAT_LEAGUE, calendarEventDate, calendarEventName, marinHeatTeamEvents, marinHeatToday } from '@/lib/calendar/marinHeat';
import { saveMarinHeatEvent } from '@/lib/calendar/saveMarinHeatEvent';
import { aiAllowed } from '@/lib/aiConsent';
import { toast } from 'sonner';
import { useDeviceType } from '@/hooks/useDeviceType';
import { downloadMediaForImport } from '@/lib/mediaUrlImport';
import { DEFAULT_VIDEO_UPLOAD_PRESET, VIDEO_UPLOAD_PRESETS, cloudinaryVideoEmergencyEnabled, type VideoUploadPreset } from '@/lib/mediaPlayback';

interface MediaUploadZoneProps {
  gameId?: string;
  teamId?: string;
  initialCalendarEvent?: string;
  initialCalendarTeam?: string;
  onUploadComplete?: () => void;
}

const MY_TEAM = 'my-team';
const NO_EVENT = 'none';

export function MediaUploadZone({ gameId, teamId, initialCalendarEvent, initialCalendarTeam, onUploadComplete }: MediaUploadZoneProps) {
  const deviceType = useDeviceType();
  const { uploadMedia } = useMediaItems();
  const { autoTag } = useMediaAI();
  const { currentTeam } = useCurrentTeam();
  // A photo with no team is visible to every signed-in account, so uploads belong to the team on screen.
  const uploadTeamId = teamId || currentTeam?.id;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [urlDialogOpen, setUrlDialogOpen] = useState(false);
  const [mediaUrl, setMediaUrl] = useState('');
  const [urlCaption, setUrlCaption] = useState('');
  const [aiTagging, setAiTagging] = useState(false);
  const [videoPreset, setVideoPreset] = useState<VideoUploadPreset>(DEFAULT_VIDEO_UPLOAD_PRESET);
  const [category, setCategory] = useState('general');
  const [calendar, setCalendar] = useState(initialCalendarEvent ? initialCalendarTeam ?? MARIN_HEAT_LEAGUE : MY_TEAM);
  const [eventId, setEventId] = useState(initialCalendarEvent ?? NO_EVENT);
  const { data: schedule, isError: scheduleError, isPending: schedulePending } = useMarinHeatSchedule(!gameId);
  const { events: savedEvents } = useSeasonCalendar(undefined, { teamId: uploadTeamId, enabled: !gameId && !!uploadTeamId });
  const isMyTeam = calendar === MY_TEAM;
  const providerEvents = marinHeatTeamEvents(schedule?.events ?? [], calendar);
  const providerEvent = providerEvents.find((event) => event.id === eventId);
  const savedEvent = isMyTeam ? savedEvents.find((event) => event.id === eventId) : undefined;
  const events = isMyTeam ? savedEvents : providerEvents;
  const today = marinHeatToday();
  const recentEvents = events.filter((event) => event.event_date <= today).reverse();
  const futureEvents = events.filter((event) => event.event_date > today);
  const invalidEvent = eventId !== NO_EVENT && !savedEvent && !providerEvent;
  const needsTeam = !!providerEvent && (!uploadTeamId || uploadTeamId.startsWith('demo-'));
  const uploadDisabled = uploading || invalidEvent || needsTeam;

  const getCalendarEventId = useCallback(async () => {
    if (providerEvent && uploadTeamId) return saveMarinHeatEvent(uploadTeamId, providerEvent);
    return savedEvent?.id;
  }, [providerEvent, savedEvent, uploadTeamId]);

  const handleFiles = useCallback(async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0 || uploadDisabled) return;

    setUploading(true);
    setUploadProgress(0);
    let seasonCalendarId: string | undefined;
    try {
      seasonCalendarId = await getCalendarEventId();
    } catch {
      setUploading(false);
      toast.error('Could not link this game to your team. Try again or choose No event.');
      return;
    }

    // Asked before anything is sent; the upload itself goes ahead either way.
    const tagWithAi = aiTagging && fileArray.some((f) => f.type.startsWith('image/')) && await aiAllowed('Photo tagging');

    let completed = 0;
    for (const file of fileArray) {
      try {
        const result = await uploadMedia.mutateAsync({
          file,
          videoPreset,
          metadata: {
            game_id: gameId || null,
            season_calendar_id: seasonCalendarId,
            team_id: uploadTeamId || undefined,
            source: 'upload',
            media_category: category,
          },
        });
        completed++;
        setUploadProgress(Math.round((completed / fileArray.length) * 100));

        // Auto-tag with AI in background
        if (tagWithAi && result?.id && file.type.startsWith('image/')) {
          autoTag.mutate({
            mediaId: result.id,
            imageUrl: result.file_url,
            fileName: file.name,
            fileType: 'image',
          });
        }
      } catch (err: any) {
        toast.error(`Failed: ${file.name}: ${err.message}`);
      }
    }

    setUploading(false);
    setUploadProgress(0);
    if (completed > 0) {
      toast.success(`${completed} file${completed > 1 ? 's' : ''} uploaded!${tagWithAi ? ' AI tagging in progress...' : ''}`);
      onUploadComplete?.();
    }
  }, [uploadMedia, gameId, uploadTeamId, onUploadComplete, category, autoTag, getCalendarEventId, uploadDisabled, videoPreset, aiTagging]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  }, [handleFiles]);

  const handleUrlImport = async () => {
    if (!mediaUrl.trim() || uploadDisabled) return;
    try {
      setUploading(true);
      const seasonCalendarId = await getCalendarEventId();
      const sourceUrl = mediaUrl.trim();
      const file = await downloadMediaForImport(sourceUrl);
      await uploadMedia.mutateAsync({
        file, videoPreset,
        metadata: {
          source: 'url_import', source_url: sourceUrl, game_id: gameId,
          team_id: uploadTeamId, caption: urlCaption, season_calendar_id: seasonCalendarId,
          media_category: category,
        },
      });
      toast.success(seasonCalendarId ? 'Media imported and linked to the event' : 'Media imported from URL!');
      setUrlDialogOpen(false);
      setMediaUrl('');
      setUrlCaption('');
      onUploadComplete?.();
    } catch (err: any) {
      toast.error(`Import failed: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const isMobile = deviceType === 'phone';

  return (
    <div className="space-y-3">
      {cloudinaryVideoEmergencyEnabled() ? <div className="space-y-1">
        <Select value={videoPreset} onValueChange={value => setVideoPreset(value as VideoUploadPreset)} disabled={uploading}>
          <SelectTrigger className="min-h-[44px] w-full sm:w-80" aria-label="MP4 video quality"><SelectValue /></SelectTrigger>
          <SelectContent>
            {Object.entries(VIDEO_UPLOAD_PRESETS).map(([value, preset]) => (
              <SelectItem key={value} value={value}>{preset.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">Emergency video processing is on. Videos are prepared as MP4 before they’re added.</p>
      </div> : <p className="text-sm text-muted-foreground">Photos can still be uploaded. Video uploads are paused while CoachCompass switches to EngineWare processing.</p>}
      {!gameId && (
        <div className="flex flex-wrap gap-2">
          <Select value={calendar} onValueChange={(value) => { setCalendar(value); setEventId(NO_EVENT); }} disabled={uploading}>
            <SelectTrigger className="min-h-[44px] w-full sm:w-64" aria-label="Upload calendar"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={MY_TEAM}>My team calendar</SelectItem>
              <SelectItem value={MARIN_HEAT_LEAGUE}>Marin Heat · Entire league</SelectItem>
              {schedule?.teams.map((team) => <SelectItem key={team.id} value={team.id}>{team.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={eventId} onValueChange={setEventId} disabled={uploading}>
            <SelectTrigger className="min-h-[44px] w-full sm:w-80" aria-label="Upload event"><SelectValue placeholder="Choose an event" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_EVENT}>No event</SelectItem>
              {[...recentEvents, ...futureEvents].map((event) => (
                <SelectItem key={event.id} value={event.id}>
                  {calendarEventDate(event)} · {calendarEventName(event)}{event.is_cancelled ? ' · Cancelled' : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {!isMyTeam && schedulePending && <p role="status" className="w-full text-sm text-muted-foreground">Loading games from Zorts…</p>}
          {!isMyTeam && scheduleError && <p role="status" className="w-full text-sm text-muted-foreground">Could not refresh games from Zorts.</p>}
          {needsTeam && <p role="status" className="w-full text-sm text-muted-foreground">Choose a Coach Compass team to attach media to this game.</p>}
          {invalidEvent && !schedulePending && <p role="status" className="w-full text-sm text-muted-foreground">Choose an available event or select No event.</p>}
        </div>
      )}
      {/* Category Selector */}
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">Category:</span>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-[130px] h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="general">General</SelectItem>
            <SelectItem value="action">Action</SelectItem>
            <SelectItem value="celebration">Celebration</SelectItem>
            <SelectItem value="team">Team</SelectItem>
            <SelectItem value="portrait">Portrait</SelectItem>
            <SelectItem value="practice">Practice</SelectItem>
            <SelectItem value="game">Game</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex items-center gap-1 ml-auto">
          <Sparkles className="w-3.5 h-3.5 text-primary" />
          <label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={aiTagging} onChange={e => setAiTagging(e.target.checked)} disabled={uploading} />Optional AI photo tagging</label>
        </div>
      </div>

      {/* Quick Action Buttons */}
      <div className={cn("grid gap-2", isMobile ? "grid-cols-2" : "grid-cols-4")}>
        <Button
          variant="outline"
          className={cn("flex flex-col gap-1 py-4", isMobile && "h-20")}
          onClick={() => cameraInputRef.current?.click()}
          disabled={uploadDisabled}
        >
          <Camera className={cn("text-primary", isMobile ? "w-7 h-7" : "w-5 h-5")} />
          <span className="text-xs font-medium">Camera</span>
        </Button>
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*,video/*"
          capture="environment"
          className="hidden"
          onChange={(e) => e.target.files && handleFiles(e.target.files)}
        />

        <Button
          variant="outline"
          className={cn("flex flex-col gap-1 py-4", isMobile && "h-20")}
          onClick={() => fileInputRef.current?.click()}
          disabled={uploadDisabled}
        >
          <Upload className={cn("text-primary", isMobile ? "w-7 h-7" : "w-5 h-5")} />
          <span className="text-xs font-medium">Upload</span>
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*,audio/*"
          multiple
          className="hidden"
          onChange={(e) => e.target.files && handleFiles(e.target.files)}
        />

        <Dialog open={urlDialogOpen} onOpenChange={setUrlDialogOpen}>
          <DialogTrigger asChild>
            <Button
              variant="outline"
              className={cn("flex flex-col gap-1 py-4", isMobile && "h-20")}
            disabled={uploadDisabled}
            >
              <Globe className={cn("text-primary", isMobile ? "w-7 h-7" : "w-5 h-5")} />
              <span className="text-xs font-medium">From URL</span>
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Import from URL</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <Input
                placeholder="Paste image or video URL..."
                value={mediaUrl}
                onChange={(e) => setMediaUrl(e.target.value)}
              />
              <Input
                placeholder="Caption (optional)"
                value={urlCaption}
                onChange={(e) => setUrlCaption(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Works with any direct image/video URL — Google Photos share links, Dropbox, OneDrive, photographer websites, etc.
              </p>
              <Button onClick={handleUrlImport} className="w-full" disabled={!mediaUrl.trim() || uploadDisabled}>
                {uploading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Link2 className="w-4 h-4 mr-2" />}
                Import Media
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <Button
          variant="outline"
          className={cn("flex flex-col gap-1 py-4", isMobile && "h-20")}
          disabled={uploading}
          onClick={() => toast.info('Cloud sources (Google Photos, Dropbox, OneDrive) — connect in Settings')}
        >
          <FolderOpen className={cn("text-primary", isMobile ? "w-7 h-7" : "w-5 h-5")} />
          <span className="text-xs font-medium">Cloud</span>
        </Button>
      </div>

      {/* Drag & Drop Zone */}
      {!isMobile && (
        <div
          className={cn(
            "border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer",
            isDragging ? "border-primary bg-primary/5 scale-[1.01]" : "border-border hover:border-primary/50 hover:bg-muted/30",
            uploading && "pointer-events-none opacity-60"
          )}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          {uploading ? (
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="w-8 h-8 text-primary animate-spin" />
              <p className="text-sm text-muted-foreground">Uploading... {uploadProgress}%</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <Upload className="w-8 h-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Drag & drop photos, videos, or audio</p>
              <p className="text-xs text-muted-foreground/60">Optional AI tagging | Max 100MB per file</p>
            </div>
          )}
        </div>
      )}

      {isMobile && uploading && (
        <div className="flex items-center gap-3 p-3 rounded-lg bg-muted">
          <Loader2 className="w-5 h-5 text-primary animate-spin" />
          <div className="flex-1">
            <div className="h-2 rounded-full bg-muted-foreground/20 overflow-hidden">
              <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${uploadProgress}%` }} />
            </div>
          </div>
          <span className="text-xs font-medium">{uploadProgress}%</span>
        </div>
      )}
    </div>
  );
}
