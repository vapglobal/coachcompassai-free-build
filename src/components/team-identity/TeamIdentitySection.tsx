import { useEffect, useState } from 'react';
import { ChevronDown, Palette, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCurrentTeam, useTeams } from '@/hooks/useTeams';
import { isDemoMode } from '@/lib/demoTeam';
import {
  DEFAULT_COLORS, DISPLAY_NAME_MAX, resolveTeamIdentity, saveLocalIdentity, TEAM_IDENTITY_EVENT,
  type TeamColors, type TeamIdentity,
} from '@/lib/teamIdentity';
import { normalizeHex } from '@/lib/teamIdentityColor';
import { cn } from '@/lib/utils';
import { IdentityPreview } from './IdentityPreview';
import { LogoInput } from './LogoInput';
import { DescribeColors, PalettePicker } from './PalettePicker';

const OPEN_KEY = 'coachcompass:team-identity-open';

function initialOpen(): boolean {
  try {
    const stored = localStorage.getItem(OPEN_KEY);
    if (stored === '1') return true;
    if (stored === '0') return false;
  } catch { /* storage blocked: fall through to the screen size */ }
  return typeof window === 'undefined' || window.innerWidth >= 768;
}

const COLOR_FIELDS: Array<{ key: keyof TeamColors; label: string; hint: string }> = [
  { key: 'primary', label: 'Main colour', hint: 'Buttons, links and the line on printouts' },
  { key: 'secondary', label: 'Second colour', hint: 'Jersey trim' },
  { key: 'accent', label: 'Accent colour', hint: 'Small highlights' },
];

function ColorField({ id, label, hint, value, onChange }: { id: string; label: string; hint: string; value: string; onChange: (hex: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => { setText(value); }, [value]);
  const valid = normalizeHex(text) !== null;
  return (
    <div className="space-y-1">
      <Label htmlFor={`${id}-hex`}>{label}</Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} picker`}
          value={value}
          onChange={(e) => onChange(e.target.value.toLowerCase())}
          className="h-11 w-14 shrink-0 cursor-pointer rounded-md border border-input bg-background p-1"
          data-testid={`${id}-picker`}
        />
        <Input
          id={`${id}-hex`}
          value={text}
          maxLength={7}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          aria-invalid={!valid}
          aria-describedby={`${id}-hint`}
          onChange={(e) => {
            setText(e.target.value);
            const hex = normalizeHex(e.target.value);
            if (hex) onChange(hex);
          }}
          onBlur={() => setText(value)}
          className="min-h-11 flex-1 font-mono text-base"
          data-testid={`${id}-hex`}
        />
      </div>
      <p id={`${id}-hint`} className={cn('text-xs', valid ? 'text-muted-foreground' : 'text-destructive')}>
        {valid ? hint : 'Use a colour code like #1f8a3b'}
      </p>
    </div>
  );
}

/**
 * "Team colours and logo": the current team's look. Pick suggested colours by mascot or colour, describe
 * them, or set your own; add the team's own logo; see it before saving. Saving re-skins the app for this team.
 */
export function TeamIdentitySection({ className }: { className?: string }) {
  const { currentTeam } = useCurrentTeam();
  const { updateTeam } = useTeams();
  const [open, setOpen] = useState(initialOpen);
  const [draft, setDraft] = useState<TeamIdentity | null>(null);
  const [saving, setSaving] = useState(false);
  const teamId = currentTeam?.id;
  const teamStamp = currentTeam?.updated_at;

  // Start from what is saved whenever the team (or its saved row) changes.
  useEffect(() => {
    setDraft(currentTeam ? resolveTeamIdentity(currentTeam) : null);
  }, [teamId, teamStamp]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!currentTeam || !draft) return null;

  const saved = resolveTeamIdentity(currentTeam);
  const dirty = JSON.stringify(saved) !== JSON.stringify(draft);
  const setColors = (colors: Partial<TeamColors>) => setDraft((d) => (d ? { ...d, ...colors } : d));
  const toggle = (next: boolean) => {
    setOpen(next);
    try { localStorage.setItem(OPEN_KEY, next ? '1' : '0'); } catch { /* not remembered */ }
  };

  const save = async () => {
    const identity: TeamIdentity = { ...draft, displayName: draft.displayName.trim() || saved.displayName };
    setSaving(true);
    try {
      if (isDemoMode()) {
        if (saveLocalIdentity(currentTeam.id, identity)) toast.success('Team colours saved on this device. Demo mode does not change the demo team for anyone else.');
        else toast.error('This browser would not save the colours.');
      } else {
        await updateTeam.mutateAsync({
          id: currentTeam.id,
          primary_color: identity.primary,
          secondary_color: identity.secondary,
          accent_color: identity.accent,
          logo_url: identity.logoUrl,
          short_name: identity.displayName || currentTeam.short_name,
        });
        window.dispatchEvent(new CustomEvent(TEAM_IDENTITY_EVENT, { detail: { teamId: currentTeam.id } }));
      }
      setDraft(identity);
    } catch {
      /* useTeams already showed why the save failed */
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className={className} data-testid="team-identity" id="team-identity">
      <Collapsible open={open} onOpenChange={toggle}>
        <CardHeader className="p-0">
          <CollapsibleTrigger
            className="flex min-h-[56px] w-full items-center gap-3 rounded-t-lg p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-6"
            data-testid="team-identity-toggle"
          >
            <Palette className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <CardTitle className="text-lg">Team colours and logo</CardTitle>
              <CardDescription>Make the app and your printouts look like {currentTeam.name}.</CardDescription>
            </span>
            <ChevronDown className={cn('h-5 w-5 shrink-0 transition-transform', open && 'rotate-180')} aria-hidden="true" />
          </CollapsibleTrigger>
        </CardHeader>
        <CollapsibleContent>
          <CardContent className="grid gap-6 p-4 pt-0 sm:p-6 sm:pt-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
            <div className="min-w-0 space-y-6">
              <div className="space-y-1">
                <Label htmlFor="team-display-name">Short team name</Label>
                <Input
                  id="team-display-name"
                  value={draft.displayName}
                  maxLength={DISPLAY_NAME_MAX}
                  onChange={(e) => setDraft({ ...draft, displayName: e.target.value.toUpperCase() })}
                  placeholder="BRONCOS"
                  className="min-h-11 text-base sm:max-w-xs"
                  data-testid="team-display-name"
                />
                <p className="text-xs text-muted-foreground">Up to {DISPLAY_NAME_MAX} letters. Shown on chips and the team switcher.</p>
              </div>

              <PalettePicker value={draft} onPick={setColors} />
              <DescribeColors value={draft} onPick={setColors} />

              <fieldset className="space-y-3">
                <legend className="text-sm font-medium">Or set your own colours</legend>
                <div className="grid gap-3 sm:grid-cols-3">
                  {COLOR_FIELDS.map((f) => (
                    <ColorField key={f.key} id={`team-${f.key}`} label={f.label} hint={f.hint} value={draft[f.key]} onChange={(hex) => setColors({ [f.key]: hex })} />
                  ))}
                </div>
              </fieldset>

              <LogoInput teamId={currentTeam.id} logoUrl={draft.logoUrl} onChange={(logoUrl) => setDraft({ ...draft, logoUrl })} />
            </div>

            <div className="min-w-0 space-y-4 lg:sticky lg:top-20 lg:self-start">
              <IdentityPreview identity={draft} teamName={currentTeam.name} />
              <div className="flex flex-wrap gap-2">
                <Button type="button" className="min-h-11 flex-1" disabled={!dirty || saving} onClick={save} data-testid="team-identity-save">
                  {saving ? 'Saving...' : dirty ? 'Save team colours' : 'Saved'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 gap-2"
                  onClick={() => setColors(DEFAULT_COLORS)}
                  data-testid="team-identity-reset"
                >
                  <RotateCcw className="h-4 w-4" /> CoachCompass pink
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">Game Day and whiteboard field colours do not change.</p>
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}

export default TeamIdentitySection;
