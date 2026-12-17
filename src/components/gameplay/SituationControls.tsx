import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { distanceToLine, formatClock } from '@/lib/situational/engine';
import { ordinal, positionLabel } from '@/lib/situational/liveGame';
import type { DownNumber } from '@/types/playCalling';
import type { Division, GameState, RuleSetField } from '@/lib/situational/types';

/** Big-tap controls for the game state. Every target is at least 44px, on phone and tablet, both ways up. */

const TAP = 'min-h-11 min-w-11';

function Group({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <p className="mb-1 text-xs font-medium text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

function Seg<T extends string | number>({
  options, value, onChange, label, testId,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
  label: string;
  testId: string;
}) {
  return (
    <div role="group" aria-label={label} className="grid gap-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }} data-testid={testId}>
      {options.map((o) => (
        <Button
          key={String(o.value)}
          type="button"
          variant={o.value === value ? 'default' : 'outline'}
          aria-pressed={o.value === value}
          className={cn(TAP, 'px-2 text-base')}
          onClick={() => onChange(o.value)}
          data-testid={`${testId}-${o.value}`}
        >
          {o.label}
        </Button>
      ))}
    </div>
  );
}

function Stepper({
  value, onMinus, onPlus, minusLabel, plusLabel, testId, display,
}: {
  value: number;
  onMinus: () => void;
  onPlus: () => void;
  minusLabel: string;
  plusLabel: string;
  testId: string;
  display?: string;
}) {
  return (
    <div className="flex items-center gap-1" data-testid={testId}>
      <Button type="button" variant="outline" className={cn(TAP, 'px-0')} onClick={onMinus} aria-label={minusLabel}>
        <Minus className="h-4 w-4" aria-hidden />
      </Button>
      <span className="min-w-[4.5rem] flex-1 text-center font-mono text-lg font-semibold tabular-nums" data-testid={`${testId}-value`}>{display ?? value}</span>
      <Button type="button" variant="outline" className={cn(TAP, 'px-0')} onClick={onPlus} aria-label={plusLabel}>
        <Plus className="h-4 w-4" aria-hidden />
      </Button>
    </div>
  );
}

interface Props {
  game: GameState;
  field: RuleSetField;
  divisions: Division[];
  onChange: (patch: Partial<GameState>) => void;
  onMoveBall: (pos: number) => void;
}

const SCORE_STEPS = [-1, 1, 2, 6];

export function SituationControls({ game, field, divisions, onChange, onMoveBall }: Props) {
  const mid = field.playingYards / 2;
  const spots = [
    { label: `Own ${field.possessionStart}`, pos: field.possessionStart },
    ...field.zones.map((z) => ({ label: z.label, pos: z.from })),
    { label: 'Midfield', pos: mid },
    ...(field.zones.length === 0 ? [{ label: 'Opp 10', pos: field.playingYards - 10 }] : []),
  ].filter((s, i, all) => all.findIndex((o) => o.pos === s.pos) === i).sort((a, b) => a.pos - b.pos);

  const setDistance = (d: number) => onChange({ distance: Math.min(field.playingYards, Math.max(1, d)) });
  const setTime = (s: number) => onChange({ timeRemaining: Math.max(0, s) });
  const time = game.timeRemaining ?? 0;

  return (
    <div className="space-y-4" data-testid="situation-controls">
      <Group label="Down">
        <Seg<number>
          testId="down"
          label="Down"
          value={game.down}
          onChange={(v) => onChange({ down: v as DownNumber })}
          options={([1, 2, 3, 4] as const).slice(0, field.downs).map((d) => ({ value: d, label: ordinal(d) }))}
        />
      </Group>

      <div className="grid grid-cols-2 gap-3">
        <Group label="Yards to go">
          <Stepper testId="distance" value={game.distance} minusLabel="One less yard to go" plusLabel="One more yard to go" onMinus={() => setDistance(game.distance - 1)} onPlus={() => setDistance(game.distance + 1)} />
          <Button type="button" variant="ghost" size="sm" className="mt-1 min-h-11 w-full text-xs" onClick={() => setDistance(distanceToLine(game.fieldPosition, { field }))}>
            Reset to the line
          </Button>
        </Group>
        <Group label="Who has the ball">
          <Seg<GameState['possession']>
            testId="possession"
            label="Possession"
            value={game.possession}
            onChange={(v) => onChange({ possession: v })}
            options={[{ value: 'offense', label: 'We do' }, { value: 'defense', label: 'They do' }]}
          />
        </Group>
      </div>

      <Group label={`Ball at: ${positionLabel(game.fieldPosition, field.playingYards)} (${field.playingYards - game.fieldPosition} yards to the end zone)`}>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Ball spot shortcuts" data-testid="spots">
          {spots.map((s) => (
            <Button
              key={s.pos}
              type="button"
              variant={game.fieldPosition === s.pos ? 'default' : 'outline'}
              className={cn(TAP, 'h-auto whitespace-normal px-3 py-1 text-left text-sm')}
              aria-pressed={game.fieldPosition === s.pos}
              onClick={() => onMoveBall(s.pos)}
            >
              {s.label}
            </Button>
          ))}
        </div>
        <div className="mt-2 flex items-center gap-1" data-testid="ball-stepper">
          {[-5, -1].map((n) => (
            <Button key={n} type="button" variant="outline" className={cn(TAP, 'flex-1')} onClick={() => onMoveBall(game.fieldPosition + n)} aria-label={`Move the ball back ${-n} yard${n === -1 ? '' : 's'}`}>
              {n}
            </Button>
          ))}
          <span className="px-2 text-xs text-muted-foreground">yards</span>
          {[1, 5].map((n) => (
            <Button key={n} type="button" variant="outline" className={cn(TAP, 'flex-1')} onClick={() => onMoveBall(game.fieldPosition + n)} aria-label={`Move the ball forward ${n} yard${n === 1 ? '' : 's'}`}>
              +{n}
            </Button>
          ))}
        </div>
      </Group>

      <div className="grid grid-cols-2 gap-3">
        <Group label="Half">
          <Seg<number>
            testId="half"
            label="Half"
            value={game.half}
            onChange={(v) => onChange({ half: v as 1 | 2 })}
            options={[{ value: 1, label: '1st' }, { value: 2, label: '2nd' }]}
          />
        </Group>
        <Group label="Timeouts left">
          <Stepper testId="timeouts" value={game.timeoutsRemaining} minusLabel="One fewer timeout" plusLabel="One more timeout" onMinus={() => onChange({ timeoutsRemaining: Math.max(0, game.timeoutsRemaining - 1) })} onPlus={() => onChange({ timeoutsRemaining: Math.min(5, game.timeoutsRemaining + 1) })} />
        </Group>
      </div>

      <Group label="Time left in the half">
        <Stepper testId="clock" value={time} display={formatClock(time)} minusLabel="One minute less" plusLabel="One minute more" onMinus={() => setTime(time - 60)} onPlus={() => setTime(time + 60)} />
        <div className="mt-1 flex gap-1">
          {[{ label: 'Under 2:00', s: 119 }, { label: '1:00', s: 60 }, { label: 'Time up', s: 0 }].map((c) => (
            <Button key={c.label} type="button" variant="outline" className={cn(TAP, 'flex-1 px-2 text-xs')} onClick={() => setTime(c.s)}>{c.label}</Button>
          ))}
        </div>
      </Group>

      <div className="grid gap-3 sm:grid-cols-2" data-testid="score">
        {([['ourScore', 'Our score'], ['opponentScore', 'Their score']] as const).map(([key, label]) => (
          <Group key={key} label={label}>
            <div className="flex items-center gap-1">
              <span className="w-10 text-center font-mono text-xl font-bold tabular-nums" data-testid={`score-${key}`}>{game[key]}</span>
              {SCORE_STEPS.map((n) => (
                <Button
                  key={n}
                  type="button"
                  variant="outline"
                  className={cn(TAP, 'flex-1 px-1')}
                  onClick={() => onChange({ [key]: Math.max(0, game[key] + n) } as Partial<GameState>)}
                  aria-label={`${n > 0 ? 'Add' : 'Remove'} ${Math.abs(n)} ${Math.abs(n) === 1 ? 'point' : 'points'}, ${label.toLowerCase()}`}
                >
                  {n > 0 ? `+${n}` : n}
                </Button>
              ))}
            </div>
          </Group>
        ))}
      </div>

      {divisions.length > 0 && (
        <Group label="Division (sets division rules)">
          <div className="flex flex-wrap gap-1" role="group" aria-label="Division" data-testid="division">
            {divisions.map((d) => (
              <Button
                key={d.id}
                type="button"
                variant={game.division === d.id ? 'default' : 'outline'}
                aria-pressed={game.division === d.id}
                className={cn(TAP, 'px-3 text-sm')}
                onClick={() => onChange({ division: game.division === d.id ? null : d.id })}
              >
                {d.label}
              </Button>
            ))}
          </div>
        </Group>
      )}
    </div>
  );
}
