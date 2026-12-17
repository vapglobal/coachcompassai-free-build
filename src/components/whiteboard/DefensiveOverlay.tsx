import { useState, useMemo, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Shield, Users, Zap, RotateCw, Eye, EyeOff, Settings, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DefensiveScheme, OpponentTeam } from '@/types/whiteboard';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { isCoverageId, type CoverageId, type ShadowDefenseFrame } from '@/lib/shadowDefense';
import { useVisibleCoverages } from '@/hooks/useVisibleContent';

interface DefensiveOverlayProps {
  schemes: DefensiveScheme[];
  opponentTeams: OpponentTeam[];
  selectedScheme: DefensiveScheme | null;
  selectedOpponent: OpponentTeam | null;
  onSchemeChange: (scheme: DefensiveScheme | null) => void;
  onOpponentChange: (opponent: OpponentTeam | null) => void;
  showDefense: boolean;
  onShowDefenseChange: (show: boolean) => void;
  isDefenseAnimated: boolean;
  onDefenseAnimatedChange: (animated: boolean) => void;
  gradeLevel: string;
  onGradeLevelChange: (level: string) => void;
}

const GRADE_LEVELS = [
  { value: '2nd', label: '2nd Grade', speedBase: 5 },
  { value: '3rd', label: '3rd Grade', speedBase: 6 },
  { value: '4th', label: '4th Grade', speedBase: 7 },
  { value: '5th', label: '5th Grade', speedBase: 7.5 },
  { value: '6th', label: '6th Grade', speedBase: 8 },
  { value: '7th', label: '7th Grade', speedBase: 8.5 },
  { value: '8th', label: '8th Grade', speedBase: 9 },
];

export function DefensiveOverlay({
  schemes,
  opponentTeams,
  selectedScheme,
  selectedOpponent,
  onSchemeChange,
  onOpponentChange,
  showDefense,
  onShowDefenseChange,
  isDefenseAnimated,
  onDefenseAnimatedChange,
  gradeLevel,
  onGradeLevelChange,
}: DefensiveOverlayProps) {
  const [showSettings, setShowSettings] = useState(false);
  const [customSpeed, setCustomSpeed] = useState(7);

  // Calculate effective speed based on grade level or opponent
  const effectiveSpeed = useMemo(() => {
    if (selectedOpponent) {
      return selectedOpponent.averageSpeed;
    }
    const grade = GRADE_LEVELS.find(g => g.value === gradeLevel);
    return grade?.speedBase || 7;
  }, [selectedOpponent, gradeLevel]);

  // Coverage type colors
  const getCoverageColor = (type: string) => {
    switch (type) {
      case 'man': return 'bg-red-500/20 text-red-400 border-red-500';
      case 'zone': return 'bg-blue-500/20 text-blue-400 border-blue-500';
      case 'hybrid': return 'bg-purple-500/20 text-purple-400 border-purple-500';
      default: return 'bg-muted';
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2">
            <Shield className="w-4 h-4 text-primary" />
            Defensive Overlay
          </CardTitle>
          <div className="flex items-center gap-2">
            <Switch
              checked={showDefense}
              onCheckedChange={onShowDefenseChange}
            />
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setShowSettings(!showSettings)}
            >
              <Settings className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {/* Scheme Selection */}
        <div className="space-y-2">
          <Label className="text-xs">Defensive Scheme</Label>
          <Select
            value={selectedScheme?.id || ''}
            onValueChange={(id) => {
              const scheme = schemes.find(s => s.id === id);
              onSchemeChange(scheme || null);
            }}
          >
            <SelectTrigger className="h-9">
              <SelectValue placeholder="Select scheme..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">None</SelectItem>
              {schemes.map(scheme => (
                <SelectItem key={scheme.id} value={scheme.id}>
                  <div className="flex items-center gap-2">
                    <span>{scheme.name}</span>
                    <Badge variant="outline" className={cn("text-[10px] h-4", getCoverageColor(scheme.coverageType))}>
                      {scheme.coverageType}
                    </Badge>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Scheme Info */}
        {selectedScheme && (
          <div className="p-2 rounded-lg bg-muted/50 space-y-1 text-xs">
            <div className="flex items-center gap-2">
              <Badge className={getCoverageColor(selectedScheme.coverageType)}>
                {selectedScheme.coverageType.toUpperCase()}
              </Badge>
              <span className="text-muted-foreground">{selectedScheme.shortName}</span>
            </div>
            {selectedScheme.description && (
              <p className="text-muted-foreground">{selectedScheme.description}</p>
            )}
            {selectedScheme.strengths.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1">
                {selectedScheme.strengths.map((s, i) => (
                  <Badge key={i} variant="outline" className="text-[10px] h-4 bg-green-500/10 text-green-400">
                    ✓ {s}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Opponent Team */}
        <div className="space-y-2">
          <Label className="text-xs">Opponent Team (Optional)</Label>
          <Select
            value={selectedOpponent?.id || ''}
            onValueChange={(id) => {
              const opponent = opponentTeams.find(o => o.id === id);
              onOpponentChange(opponent || null);
            }}
          >
            <SelectTrigger className="h-9">
              <SelectValue placeholder="Generic opponent..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">Generic (use grade level)</SelectItem>
              {opponentTeams.map(team => (
                <SelectItem key={team.id} value={team.id}>
                  <div className="flex items-center gap-2">
                    {team.color && (
                      <div 
                        className="w-3 h-3 rounded-full border"
                        style={{ backgroundColor: team.color }}
                      />
                    )}
                    <span>{team.name}</span>
                    <span className="text-muted-foreground text-[10px]">
                      ({team.gradeLevel})
                    </span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Extended Settings */}
        {showSettings && (
          <div className="space-y-3 pt-2 border-t">
            {/* Grade Level (if no specific opponent) */}
            {!selectedOpponent && (
              <div className="space-y-2">
                <Label className="text-xs">Opponent Grade Level</Label>
                <Select value={gradeLevel} onValueChange={onGradeLevelChange}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GRADE_LEVELS.map(grade => (
                      <SelectItem key={grade.value} value={grade.value}>
                        {grade.label} (Speed: {grade.speedBase})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Speed Slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs">Defender Speed</Label>
                <span className="text-xs font-mono text-muted-foreground">
                  {effectiveSpeed.toFixed(1)}/10
                </span>
              </div>
              <Slider
                value={[effectiveSpeed]}
                onValueChange={([v]) => setCustomSpeed(v)}
                min={3}
                max={10}
                step={0.5}
                disabled={!!selectedOpponent}
              />
              <p className="text-[10px] text-muted-foreground">
                {effectiveSpeed < 6 ? 'Slow - easy to beat' :
                 effectiveSpeed < 8 ? 'Average - competitive' :
                 'Fast - challenging'}
              </p>
            </div>

            {/* Animated Defense Toggle */}
            <div className="flex items-center justify-between">
              <Label htmlFor="animate-defense" className="text-xs">
                Animate defenders
              </Label>
              <Switch
                id="animate-defense"
                checked={isDefenseAnimated}
                onCheckedChange={onDefenseAnimatedChange}
              />
            </div>
          </div>
        )}

        {/* Quick Scheme Buttons */}
        <div className="flex flex-wrap gap-1 pt-2 border-t">
          {schemes.slice(0, 4).map(scheme => (
            <Tooltip key={scheme.id}>
              <TooltipTrigger asChild>
                <Button
                  variant={selectedScheme?.id === scheme.id ? 'default' : 'outline'}
                  size="sm"
                  className="h-7 text-xs flex-1"
                  onClick={() => onSchemeChange(scheme)}
                >
                  {scheme.shortName}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p className="font-semibold">{scheme.name}</p>
                <p className="text-xs text-muted-foreground">{scheme.coverageType} coverage</p>
              </TooltipContent>
            </Tooltip>
          ))}
        </div>

        {!showDefense && selectedScheme && (
          <p className="text-[10px] text-center text-muted-foreground">
            Defense overlay is hidden. Toggle switch to show.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Shadow defense (drawn under the offense on the football field)
// ---------------------------------------------------------------------------

const SHADOW_RED = '#EF4444';

/**
 * SVG layer for one frame of the shadow defense. Pointer events are off so it never blocks the field.
 * `under` (default) is drawn behind the offense; `over` is only a dashed ring and label per defender,
 * drawn on top so a defender shadowing a receiver stays visible when the offense markers cover it.
 */
export function ShadowDefenseLayer({ frame, part = 'under' }: { frame: ShadowDefenseFrame; part?: 'under' | 'over' }) {
  if (part === 'over') {
    return (
      <g data-testid="shadow-defense-rings" style={{ pointerEvents: 'none' }}>
        {frame.defenders.map((d) => (
          <g key={d.id} data-testid={`shadow-ring-${d.id}`} transform={`translate(${d.x}, ${d.y})`}>
            <circle r="4.9" fill="none" stroke={SHADOW_RED} strokeWidth="0.9" strokeDasharray="1.6,1.1" opacity="0.95" />
            <text textAnchor="middle" dy="-5.8" fill="#FECACA" stroke="#7F1D1D" strokeWidth="0.5" paintOrder="stroke" fontSize="2.6" fontWeight="bold">{d.label}</text>
          </g>
        ))}
      </g>
    );
  }
  return (
    <g
      data-testid="shadow-defense"
      data-coverage={frame.coverage}
      style={{ pointerEvents: 'none' }}
    >
      <defs>
        <marker id="shadow-arrow" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="4" markerHeight="4" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill={SHADOW_RED} />
        </marker>
      </defs>

      {frame.zones.map((z) => (
        <g key={z.id} data-testid={`shadow-zone-${z.id}`} data-hot={z.hot ? 'true' : 'false'}>
          {z.kind === 'rect' ? (
            <rect x={z.x} y={z.y} width={z.w} height={z.h} rx="2" fill={SHADOW_RED} opacity={z.hot ? 0.26 : 0.1} stroke={SHADOW_RED} strokeWidth="0.4" strokeDasharray="2,1.5" />
          ) : (
            <ellipse cx={z.x + z.w / 2} cy={z.y + z.h / 2} rx={z.w / 2} ry={z.h / 2} fill={SHADOW_RED} opacity={z.hot ? 0.26 : 0.1} stroke={SHADOW_RED} strokeWidth="0.4" strokeDasharray="2,1.5" />
          )}
          <text x={z.x + z.w / 2} y={z.y + z.h / 2 + 1} textAnchor="middle" fill="#FFFFFF" fontSize="2.6" fontWeight="bold" opacity="0.55">{z.label}</text>
        </g>
      ))}

      {frame.arrows.map((a) => (
        <line
          key={a.id}
          data-arrow={a.kind}
          x1={a.from.x}
          y1={a.from.y}
          x2={a.to.x}
          y2={a.to.y}
          stroke={SHADOW_RED}
          strokeWidth={a.kind === 'blitz' ? 1.2 : 0.6}
          strokeDasharray={a.kind === 'man' ? '0.8,1.6' : a.kind === 'drop' ? '2,2' : undefined}
          strokeLinecap="round"
          opacity={a.kind === 'blitz' ? 0.75 : 0.45}
          markerEnd={a.kind === 'man' ? undefined : 'url(#shadow-arrow)'}
        />
      ))}

      {frame.defenders.map((d) => (
        <g key={d.id} data-testid={`shadow-defender-${d.id}`} data-role={d.role} transform={`translate(${d.x}, ${d.y})`}>
          <circle r="4.4" fill={SHADOW_RED} opacity="0.5" stroke="#7F1D1D" strokeWidth="0.5" />
          <text textAnchor="middle" dy="1.1" fill="#FFFFFF" fontSize={d.label.length > 2 ? 2.6 : 3.2} fontWeight="bold">{d.label}</text>
        </g>
      ))}
    </g>
  );
}

interface ShadowDefenseControlsProps {
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  coverage: CoverageId;
  onCoverageChange: (coverage: CoverageId) => void;
  /** Icon-only toggle, for the phone toolbar. */
  compact?: boolean;
  className?: string;
}

/** "Show defense" toggle with a coverage menu (Cover 2, Cover 3, Man, Blitz). */
export function ShadowDefenseControls({
  enabled,
  onEnabledChange,
  coverage,
  onCoverageChange,
  compact = false,
  className,
}: ShadowDefenseControlsProps) {
  const coverages = useVisibleCoverages();
  const current = coverages.find((c) => c.id === coverage) ?? coverages[0];
  // An admin hid the defensive coverages: the whole control goes away.
  if (!current) return null;
  return (
    <div role="group" aria-label="Shadow defense" className={cn('inline-flex shrink-0 rounded-lg border overflow-hidden', className)}>
      <Button
        type="button"
        variant={enabled ? 'default' : 'ghost'}
        size="sm"
        aria-label="Show defense"
        aria-pressed={enabled}
        title="Show a faint shadow defense and how it reacts during the play"
        className={cn('h-9 max-md:h-11 [@media(pointer:coarse)]:h-11 rounded-none gap-1 px-2 text-xs', compact && 'h-11')}
        onClick={() => onEnabledChange(!enabled)}
      >
        <Shield className="w-4 h-4" />
        {compact ? <span className="sr-only">Show defense</span> : <span>Show defense</span>}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Defense coverage"
            className={cn('h-9 max-md:h-11 [@media(pointer:coarse)]:h-11 rounded-none border-l gap-1 px-2 text-xs', compact && 'h-11')}
          >
            {compact ? current.short : current.label}
            <ChevronDown className="w-3 h-3" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel className="text-xs">Defense coverage</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={coverage}
            onValueChange={(v) => {
              if (!isCoverageId(v)) return;
              onCoverageChange(v);
              if (!enabled) onEnabledChange(true);
            }}
          >
            {coverages.map((c) => (
              <DropdownMenuRadioItem key={c.id} value={c.id} aria-label={c.label}>
                <div>
                  <div className="text-sm font-medium">{c.label}</div>
                  <div className="text-xs text-muted-foreground">{c.blurb}</div>
                </div>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
