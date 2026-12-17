import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, ArrowRight, Bell, CalendarPlus, Mail, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { supabase } from '@/integrations/supabase/client';
import { useCurrentTeam } from '@/hooks/useTeams';
import { usePlayers } from '@/hooks/usePlayers';
import { usePracticePlans } from '@/hooks/usePracticePlans';
import { SeasonCalendarEvent, useCalendarMutations, type NewCalendarEvent } from '@/hooks/useSeasonCalendar';
import { DURATIONS, EVENT_TYPES, findConflicts, weeklyDates, type NewEventType } from '@/lib/calendar/schedule';
import { LIBRARY_DRILLS } from '@/lib/drillCatalog';
import { isDemoMode } from '@/lib/demoTeam';
import {
  CommsError, DEFAULT_AUDIENCE, commsQaActive, isYouTubeUrl, previewComms, sendComms,
  type Audience, type AudienceConfig, type Channel, type CommsPreview,
} from '@/lib/commsApi';
import {
  WIZARD_STEPS, audienceSummary, buildCommsRequest, sendLaterIso, suggestVideos, type VideoRow, type WizardStep,
} from '@/lib/calendar/eventWizard';
import { contactProgress } from '@/lib/roster/contacts';
import { MultiPick } from './MultiPick';

interface AddEventDialogProps {
  events: SeasonCalendarEvent[];
  leagueSeasonId?: string;
  teamName: string;
  defaultType?: NewEventType;
}

const today = () => new Date().toISOString().slice(0, 10);
const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
type SendMode = 'now' | 'later' | 'none';

const AUDIENCE_ROWS: { id: Audience; label: string; hint: string }[] = [
  { id: 'parents', label: 'Parents on the roster', hint: 'App users get a push; parent emails come from the roster' },
  { id: 'players', label: 'Players', hint: 'App only. CoachCompass never emails players' },
  { id: 'assistants', label: 'Assistant coaches', hint: 'Coaches and stat keepers on this team' },
];

/**
 * "Add to the calendar" as a 4-step wizard: the event, what goes with it (plan, drills, invite, snacks, videos),
 * who gets it and how, then a preview of the exact push and email with Send now / Send later / calendar only.
 */
export function AddEventDialog({ events, leagueSeasonId, teamName, defaultType = 'practice' }: AddEventDialogProps) {
  const { currentTeam } = useCurrentTeam();
  const { addEvents } = useCalendarMutations();
  const { plans, save: savePlan } = usePracticePlans();
  const { players } = usePlayers();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<WizardStep>('basics');
  // step 1
  const [type, setType] = useState<NewEventType>(defaultType);
  const [date, setDate] = useState(today());
  const [time, setTime] = useState('17:30');
  const [duration, setDuration] = useState(90);
  const [location, setLocation] = useState('');
  const [field, setField] = useState('');
  const [opponent, setOpponent] = useState('');
  const [notes, setNotes] = useState('');
  const [homeGame, setHomeGame] = useState(true);
  const [repeat, setRepeat] = useState(false);
  const [weeks, setWeeks] = useState(6);
  // step 2
  const [planId, setPlanId] = useState<string[]>([]);
  const [drillIds, setDrillIds] = useState<string[]>([]);
  const [savePicked, setSavePicked] = useState(false);
  const [ics, setIcs] = useState(true);
  const [snacks, setSnacks] = useState(true);
  const [videoUrls, setVideoUrls] = useState<string[]>([]);
  const [pasted, setPasted] = useState('');
  const [extraVideos, setExtraVideos] = useState<{ url: string; title: string }[]>([]);
  const [message, setMessage] = useState('');
  // step 3 + 4
  const [audience, setAudience] = useState<AudienceConfig>(DEFAULT_AUDIENCE);
  const [mode, setMode] = useState<SendMode>('now');
  const [laterAt, setLaterAt] = useState('');
  const [preview, setPreview] = useState<CommsPreview | null>(null);
  const [previewError, setPreviewError] = useState('');
  const [busy, setBusy] = useState(false);

  const teamId = currentTeam && !currentTeam.id.startsWith('demo-') ? currentTeam.id : null;
  const canMessage = (!!teamId && !isDemoMode()) || commsQaActive();
  const dates = useMemo(() => (repeat && type !== 'game' ? weeklyDates(date, weeks) : [date]), [repeat, type, date, weeks]);
  const conflicts = useMemo(
    () => findConflicts(dates.map((d) => ({ date: d, time: time || null, durationMin: duration, location })), events),
    [dates, time, duration, location, events],
  );
  const basicsValid = !!date && (type !== 'game' || opponent.trim().length > 0);
  const progress = useMemo(() => contactProgress(players), [players]);

  const { data: videoRows = [] } = useQuery({
    queryKey: ['drill-library-videos'],
    enabled: open && step === 'extras',
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<VideoRow[]> => {
      const { data, error } = await supabase.from('drill_library').select('id, title, video_url, category, skill_focus')
        .eq('is_active', true).not('video_url', 'is', null).limit(100);
      if (error) return [];
      return (data ?? []) as VideoRow[];
    },
  });
  const suggested = useMemo(() => suggestVideos(type, videoRows), [type, videoRows]);
  const videoOptions = useMemo(() => [...suggested, ...extraVideos].map((v) => ({ value: v.url, label: v.title || v.url })), [suggested, extraVideos]);

  const drillOptions = useMemo(() => LIBRARY_DRILLS.map((d) => ({ value: d.id, label: d.name, hint: `${d.minutes} min` })), []);
  const planOptions = useMemo(() => plans.map((p) => ({ value: p.id, label: p.name, hint: `${p.items.length} drills` })), [plans]);
  const plan = plans.find((p) => p.id === planId[0]) ?? null;
  const pickedDrills = useMemo(() => drillIds.map((id) => LIBRARY_DRILLS.find((d) => d.id === id)).filter(Boolean) as typeof LIBRARY_DRILLS, [drillIds]);

  const onTypeChange = (next: NewEventType) => {
    setType(next);
    setDuration(EVENT_TYPES.find((t) => t.id === next)?.defaultMinutes ?? 60);
    if (next === 'game') setRepeat(false);
  };

  const reset = () => { setStep('basics'); setNotes(''); setMessage(''); setPreview(null); setPreviewError(''); setMode('now'); setLaterAt(''); setDrillIds([]); setPlanId([]); setVideoUrls([]); };

  const request = (eventIds: string[]) => {
    const all = [...suggested, ...extraVideos];
    return buildCommsRequest({
      teamId: teamId ?? 'qa-team',
      basics: { type, dates, time, minutes: duration, location, field, opponent, notes },
      eventIds,
      extras: {
        plan: plan ? { id: plan.id, name: plan.name, items: plan.items.map((i) => ({ name: i.name, minutes: i.minutes })) } : null,
        drills: pickedDrills.map((d) => ({ name: d.name, minutes: d.minutes })),
        videos: videoUrls.map((u) => all.find((v) => v.url === u)).filter(Boolean) as { url: string; title: string }[],
        ics,
        snacks: snacks && type !== 'event',
      },
      audience,
      message,
      sendAt: mode === 'later' ? sendLaterIso(laterAt) : null,
    });
  };

  useEffect(() => {
    if (step !== 'preview' || !open || !canMessage) return;
    let live = true;
    setPreview(null);
    setPreviewError('');
    previewComms(request([]))
      .then((p) => { if (live) setPreview(p); })
      .catch((e: unknown) => { if (live) setPreviewError(e instanceof CommsError ? e.message : 'Could not build the preview.'); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, open]);

  const addPasted = () => {
    const url = pasted.trim();
    if (!isYouTubeUrl(url)) { toast.error('Paste a YouTube video link (youtube.com/watch?v=... or youtu.be/...)'); return; }
    if (!extraVideos.some((v) => v.url === url)) setExtraVideos((v) => [...v, { url, title: 'Video from the coach' }]);
    setVideoUrls((v) => (v.includes(url) ? v : [...v, url]));
    setPasted('');
  };

  const setAud = (id: Audience, patch: Partial<{ on: boolean; channel: Channel }>) =>
    setAudience((a) => ({ ...a, [id]: { ...a[id], ...patch } }));

  const laterIso = mode === 'later' ? sendLaterIso(laterAt) : null;
  const sendBlocked = mode !== 'none' && (!canMessage || !!previewError || !preview || (mode === 'later' && !laterIso)
    || (preview.counts.email + preview.counts.push === 0));

  const finish = async () => {
    setBusy(true);
    try {
      const ids = dates.map(() => newId());
      const rows: (NewCalendarEvent & { id: string })[] = dates.map((d, i) => ({
        id: ids[i],
        league_season_id: leagueSeasonId ?? null,
        team_id: teamId,
        event_type: type,
        event_date: d,
        event_time: time || null,
        home_team: type === 'game' ? (homeGame ? teamName : opponent.trim()) : teamName,
        away_team: type === 'game' ? (homeGame ? opponent.trim() : teamName) : null,
        home_score: null,
        away_score: null,
        location: location.trim() || null,
        field_name: field.trim() || null,
        status: 'scheduled',
        notes: notes.trim() || null,
        mvp_home: null,
        mvp_away: null,
        week_number: null,
        is_cancelled: false,
      }));
      await addEvents.mutateAsync(rows);
      if (savePicked && pickedDrills.length > 0) {
        await savePlan({
          id: newId(), name: `${EVENT_TYPES.find((t) => t.id === type)?.label ?? 'Practice'} ${date}`, sport: 'flag_football', notes: notes.trim(),
          weights: {}, updatedAt: Date.now(),
          items: pickedDrills.map((d) => ({ uid: newId(), drillId: d.id, name: d.name, skill: d.skill, minutes: d.minutes })),
        });
      }
      if (mode !== 'none' && canMessage) {
        const out = await sendComms(request(ids));
        const who = `${out.counts.push} app ${out.counts.push === 1 ? 'user' : 'users'} and ${out.counts.email} ${out.counts.email === 1 ? 'email' : 'emails'}`;
        if (out.duplicate) toast.info('That message was already sent; nobody gets it twice.');
        else if (out.status === 'queued') toast.success(`Scheduled for ${new Date(out.send_at).toLocaleString()} to ${who}`);
        else toast.success(`Sent to ${who}`);
      }
      setOpen(false);
      reset();
    } catch (e) {
      toast.error(e instanceof CommsError ? `Saved to the calendar, but the message did not go out: ${e.message}` : 'Could not finish. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const idx = WIZARD_STEPS.findIndex((s) => s.id === step);
  const go = (d: 1 | -1) => setStep(WIZARD_STEPS[Math.max(0, Math.min(WIZARD_STEPS.length - 1, idx + d))].id);

  return (
    <>
      <Button type="button" className="h-[44px] gap-2" onClick={() => setOpen(true)} data-testid="add-event-open">
        <CalendarPlus className="h-4 w-4" /> Add practice or game
      </Button>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
        <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto" data-testid="add-event-dialog">
          <DialogHeader>
            <DialogTitle>Add to the calendar</DialogTitle>
            <DialogDescription>Step {idx + 1} of {WIZARD_STEPS.length}: {WIZARD_STEPS[idx].label}</DialogDescription>
          </DialogHeader>
          <ol className="grid grid-cols-4 gap-1" aria-label="Steps">
            {WIZARD_STEPS.map((s, i) => (
              <li key={s.id} className={`h-1.5 rounded-full ${i <= idx ? 'bg-primary' : 'bg-muted'}`} aria-current={i === idx ? 'step' : undefined}>
                <span className="sr-only">{s.label}</span>
              </li>
            ))}
          </ol>

          {step === 'basics' && (
            <div className="space-y-4" data-testid="wizard-step-basics">
              <ToggleGroup type="single" value={type} onValueChange={(v) => v && onTypeChange(v as NewEventType)} className="grid grid-cols-4 gap-1" aria-label="Event type">
                {EVENT_TYPES.map((t) => (
                  <ToggleGroupItem key={t.id} value={t.id} className="h-[44px] px-1 text-sm" data-testid={`event-type-${t.id}`}>{t.label}</ToggleGroupItem>
                ))}
              </ToggleGroup>

              {type === 'game' && (
                <div className="grid gap-2 sm:grid-cols-[1fr_8rem]">
                  <div>
                    <Label htmlFor="ev-opp">Opponent</Label>
                    <Input id="ev-opp" value={opponent} onChange={(e) => setOpponent(e.target.value)} placeholder="Team name" className="h-[44px] text-base md:text-sm" data-testid="event-opponent" />
                  </div>
                  <div>
                    <Label>Home or away</Label>
                    <Select value={homeGame ? 'home' : 'away'} onValueChange={(v) => setHomeGame(v === 'home')}>
                      <SelectTrigger className="h-[44px] text-base md:text-sm" aria-label="Home or away"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="home">Home</SelectItem>
                        <SelectItem value="away">Away</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="ev-date">Date</Label>
                  <Input id="ev-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-[44px] text-base md:text-sm" data-testid="event-date" />
                </div>
                <div>
                  <Label htmlFor="ev-time">Start time</Label>
                  <Input id="ev-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} className="h-[44px] text-base md:text-sm" data-testid="event-time" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Length</Label>
                  <Select value={String(duration)} onValueChange={(v) => setDuration(Number(v))}>
                    <SelectTrigger className="h-[44px] text-base md:text-sm" aria-label="Length"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {DURATIONS.map((m) => <SelectItem key={m} value={String(m)}>{m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="ev-field">Field</Label>
                  <Input id="ev-field" value={field} onChange={(e) => setField(e.target.value)} placeholder="Field 2" className="h-[44px] text-base md:text-sm" />
                </div>
              </div>

              <div>
                <Label htmlFor="ev-loc">Location</Label>
                <Input id="ev-loc" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Park or school name" className="h-[44px] text-base md:text-sm" data-testid="event-location" />
              </div>

              {type !== 'game' && (
                <div className="rounded-md border p-3">
                  <label className="flex min-h-[44px] items-center gap-2 text-sm">
                    <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} className="h-5 w-5" data-testid="event-repeat" />
                    Repeat every week
                  </label>
                  {repeat && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                      <Label htmlFor="ev-weeks">For</Label>
                      <Input id="ev-weeks" type="number" inputMode="numeric" min={2} max={26} value={weeks} onChange={(e) => setWeeks(Number(e.target.value) || 2)} className="h-[44px] w-20 text-base" data-testid="event-weeks" />
                      <span>weeks ({dates.length} dates, last {dates[dates.length - 1]})</span>
                    </div>
                  )}
                </div>
              )}

              <div>
                <Label htmlFor="ev-notes">Notes for parents</Label>
                <Textarea id="ev-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Bring flags and water" className="min-h-20 text-base md:text-sm" />
              </div>

              {conflicts.length > 0 && (
                <div className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm" role="alert" data-testid="event-conflicts">
                  <p className="mb-1 flex items-center gap-1 font-medium"><AlertTriangle className="h-4 w-4 text-amber-600" /> {conflicts.length} conflict{conflicts.length === 1 ? '' : 's'} with your calendar</p>
                  <ul className="list-disc pl-5">
                    {conflicts.slice(0, 4).map((c) => (
                      <li key={`${c.date}-${c.withId}`}>{c.date}: {c.reason === 'overlap' ? 'overlaps' : 'little travel time before or after'} {c.withLabel}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {step === 'extras' && (
            <div className="space-y-4" data-testid="wizard-step-extras">
              {(type === 'practice' || type === 'event') && (
                <div className="space-y-2 rounded-md border p-3">
                  <MultiPick label="Practice plan" placeholder={plans.length ? 'Pick a saved plan' : 'No saved plans yet'} options={planOptions}
                    value={planId} onChange={setPlanId} multiple={false} testId="wizard-plan" emptyText="No plan with that name." />
                  {plan && <p className="text-xs text-muted-foreground">{plan.items.length} drills, {plan.items.reduce((n, i) => n + i.minutes, 0)} min. Parents see the drill list.</p>}
                  <p className="text-xs text-muted-foreground">Or pick drills below and tick "Save as a new plan".</p>
                </div>
              )}
              <div className="space-y-2 rounded-md border p-3">
                <MultiPick label="Drills" placeholder="Pick drills from the library" options={drillOptions} value={drillIds} onChange={setDrillIds} testId="wizard-drills" />
                {pickedDrills.length > 0 && (
                  <label className="flex min-h-[44px] items-center gap-2 text-sm">
                    <input type="checkbox" checked={savePicked} onChange={(e) => setSavePicked(e.target.checked)} className="h-5 w-5" data-testid="wizard-save-plan" />
                    Save as a new plan ({pickedDrills.reduce((n, d) => n + d.minutes, 0)} min)
                  </label>
                )}
              </div>
              <div className="space-y-1 rounded-md border p-3">
                <p className="text-sm font-medium">Schedule</p>
                <p className="text-sm text-muted-foreground">{dates.length > 1 ? `Repeats weekly: ${dates.length} dates, ${dates[0]} to ${dates[dates.length - 1]}.` : `One date: ${dates[0]}.`} Change it in step 1.</p>
                <label className="flex min-h-[44px] items-center gap-2 text-sm">
                  <input type="checkbox" checked={ics} onChange={(e) => setIcs(e.target.checked)} className="h-5 w-5" data-testid="wizard-ics" />
                  Attach a calendar invite (.ics) to the email
                </label>
                {type !== 'event' && (
                  <label className="flex min-h-[44px] items-center gap-2 text-sm">
                    <input type="checkbox" checked={snacks} onChange={(e) => setSnacks(e.target.checked)} className="h-5 w-5" data-testid="wizard-snacks" />
                    Ask parents to sign up for snacks
                  </label>
                )}
              </div>
              <div className="space-y-2 rounded-md border p-3">
                <MultiPick label="Drill videos" placeholder={videoOptions.length ? `Pick videos for this ${type}` : 'No drill videos published yet'}
                  options={videoOptions} value={videoUrls} onChange={setVideoUrls} testId="wizard-videos" />
                {suggested.length === 0 && <p className="text-xs text-muted-foreground">No CoachCompass drill videos are on YouTube yet. You can paste a YouTube link.</p>}
                <div className="flex gap-2">
                  <Input value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="https://www.youtube.com/watch?v=..." className="h-[44px] text-base md:text-sm" aria-label="YouTube link" data-testid="wizard-video-paste" />
                  <Button type="button" variant="outline" className="h-[44px]" onClick={addPasted}>Add</Button>
                </div>
              </div>
              <div>
                <Label htmlFor="ev-msg">Message to go with it (optional)</Label>
                <Textarea id="ev-msg" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Great week, team. See you Thursday!" className="min-h-16 text-base md:text-sm" data-testid="wizard-message" />
              </div>
            </div>
          )}

          {step === 'audience' && (
            <div className="space-y-3" data-testid="wizard-step-audience">
              {AUDIENCE_ROWS.map((r) => (
                <div key={r.id} className="rounded-md border p-3">
                  <label className="flex min-h-[44px] items-center gap-2 text-sm font-medium">
                    <input type="checkbox" checked={audience[r.id].on} onChange={(e) => setAud(r.id, { on: e.target.checked })} className="h-5 w-5" data-testid={`aud-${r.id}`} />
                    {r.label}
                  </label>
                  <p className="mb-2 text-xs text-muted-foreground">{r.hint}</p>
                  {audience[r.id].on && r.id !== 'players' && (
                    <ToggleGroup type="single" value={audience[r.id].channel} onValueChange={(v) => v && setAud(r.id, { channel: v as Channel })} className="grid grid-cols-3 gap-1" aria-label={`How ${r.label} get it`}>
                      <ToggleGroupItem value="push" className="h-[44px] gap-1 text-sm" data-testid={`aud-${r.id}-push`}><Smartphone className="h-4 w-4" /> App</ToggleGroupItem>
                      <ToggleGroupItem value="email" className="h-[44px] gap-1 text-sm" data-testid={`aud-${r.id}-email`}><Mail className="h-4 w-4" /> Email</ToggleGroupItem>
                      <ToggleGroupItem value="both" className="h-[44px] text-sm" data-testid={`aud-${r.id}-both`}>Both</ToggleGroupItem>
                    </ToggleGroup>
                  )}
                  {r.id === 'parents' && audience.parents.on && progress.total > 0 && (
                    <p className={`mt-2 text-xs ${progress.withEmail < progress.total ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground'}`} data-testid="aud-contact-progress">
                      {progress.withEmail} of {progress.total} players have a parent email. <a href="/roster#parent-contacts" className="underline">Finish the roster</a>
                    </p>
                  )}
                </div>
              ))}
              <p className="text-sm">Goes to: <strong>{audienceSummary(audience)}</strong></p>
            </div>
          )}

          {step === 'preview' && (
            <div className="space-y-4" data-testid="wizard-step-preview">
              {!canMessage && <p className="rounded-md border p-3 text-sm">Demo mode: this adds the event on this device only. Messages go out from a signed-in team.</p>}
              {canMessage && !preview && !previewError && <p className="text-sm text-muted-foreground">Building the preview...</p>}
              {previewError && <p className="rounded-md border border-destructive/50 p-3 text-sm text-destructive" role="alert">{previewError}</p>}
              {preview && (
                <>
                  <p className="text-sm" data-testid="preview-counts">
                    Push to <strong>{preview.counts.push}</strong> app {preview.counts.push === 1 ? 'user' : 'users'}, email to <strong>{preview.counts.email}</strong> {preview.counts.email === 1 ? 'address' : 'addresses'}.
                    {preview.counts.no_email > 0 && <> {preview.counts.no_email} {preview.counts.no_email === 1 ? 'player has' : 'players have'} no parent email yet.</>}
                  </p>
                  {preview.counts.push > 0 && (
                    <div className="rounded-2xl border bg-muted/40 p-3" data-testid="preview-push">
                      <p className="mb-1 flex items-center gap-1 text-xs text-muted-foreground"><Bell className="h-3 w-3" /> Push notification</p>
                      <p className="text-sm font-semibold">{preview.push.title}</p>
                      <p className="text-sm">{preview.push.body}</p>
                    </div>
                  )}
                  {preview.counts.email > 0 && (
                    <div className="space-y-1" data-testid="preview-email">
                      <p className="text-xs text-muted-foreground">Email subject</p>
                      <p className="text-sm font-semibold">{preview.email.subject}</p>
                      <iframe title="Email preview" sandbox="" srcDoc={preview.email.html} className="h-80 w-full rounded-md border bg-white" />
                      {preview.email.ics && <p className="text-xs text-muted-foreground">Attached: calendar invite (.ics)</p>}
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">Your plan: up to {preview.limits.sends_per_day} team messages a day, {preview.limits.recipients} people each.</p>
                </>
              )}
              <ToggleGroup type="single" value={mode} onValueChange={(v) => v && setMode(v as SendMode)} className="grid grid-cols-3 gap-1" aria-label="When to send">
                <ToggleGroupItem value="now" className="h-[44px] text-sm" disabled={!canMessage} data-testid="send-mode-now">Send now</ToggleGroupItem>
                <ToggleGroupItem value="later" className="h-[44px] text-sm" disabled={!canMessage} data-testid="send-mode-later">Send later</ToggleGroupItem>
                <ToggleGroupItem value="none" className="h-[44px] px-1 text-sm" data-testid="send-mode-none">Calendar only</ToggleGroupItem>
              </ToggleGroup>
              {mode === 'later' && (
                <div>
                  <Label htmlFor="ev-later">Send on</Label>
                  <Input id="ev-later" type="datetime-local" value={laterAt} onChange={(e) => setLaterAt(e.target.value)} className="h-[44px] text-base md:text-sm" data-testid="send-later-at" />
                  {laterAt && !laterIso && <p className="mt-1 text-xs text-destructive">Pick a time in the future.</p>}
                </div>
              )}
            </div>
          )}

          <DialogFooter className="flex-row gap-2 sm:gap-2">
            {idx === 0
              ? <Button type="button" variant="outline" className="h-[44px] flex-1 sm:flex-none" onClick={() => setOpen(false)}>Cancel</Button>
              : <Button type="button" variant="outline" className="h-[44px] flex-1 gap-1 sm:flex-none" onClick={() => go(-1)} data-testid="wizard-back"><ArrowLeft className="h-4 w-4" /> Back</Button>}
            {step !== 'preview'
              ? <Button type="button" className="h-[44px] flex-1 gap-1 sm:flex-none" disabled={!basicsValid} onClick={() => go(1)} data-testid="wizard-next">Next <ArrowRight className="h-4 w-4" /></Button>
              : <Button type="button" className="h-[44px] flex-1 sm:flex-none" disabled={!basicsValid || busy || addEvents.isPending || sendBlocked} onClick={() => void finish()} data-testid="event-save">
                  {mode === 'none' ? (dates.length > 1 ? `Add ${dates.length} events` : 'Add to calendar') : mode === 'later' ? 'Add and schedule' : 'Add and send'}
                </Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
