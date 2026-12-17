import { useState } from 'react';
import { ListPlus, Minus, Plus, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { PlayResult, PlayLogEntry } from '@/lib/situational/liveGame';
import type { PlayRef } from '@/lib/situational/session';
import type { GameState, PlayResultKind } from '@/lib/situational/types';

const TAP = 'min-h-11 min-w-11';

const RESULT_LABEL: Record<PlayResultKind, string> = {
  gain: 'Gain', loss: 'Loss', incomplete: 'Incomplete', td: 'Touchdown', turnover: 'Interception', flag: 'Flag', pat: 'Try', played: 'Played',
};

export function resultText(e: PlayLogEntry): string {
  if (e.result === 'gain') return `Gain +${e.yards}`;
  if (e.result === 'loss') return `Loss -${e.yards}`;
  return RESULT_LABEL[e.result];
}

interface Props {
  game: GameState;
  rotation: PlayRef[];
  upNext: PlayRef | null;
  index: number;
  awaiting: boolean;
  history: PlayLogEntry[];
  canUndo: boolean;
  onBreak: () => void;
  onResult: (r: PlayResult) => void;
  onUndo: () => void;
  onJump: (i: number) => void;
  onPickPlays: () => void;
  /** After Stop Game: the rotation and the history to look at, nothing to tap. */
  readOnly?: boolean;
}

/**
 * The rotation: the plays picked for this drive, a big Break button, one-tap results, and the history.
 * Break = the huddle breaks and the play is run; the result you tap next moves the game state on and
 * brings up the next play in the rotation.
 */
export function PlayRotationCard({ game, rotation, upNext, index, awaiting, history, canUndo, onBreak, onResult, onUndo, onJump, onPickPlays, readOnly = false }: Props) {
  const [yards, setYards] = useState(5);
  const [showAll, setShowAll] = useState(false);
  const ours = game.possession === 'offense' && game.phase === 'scrimmage';
  const pat = game.phase === 'pat';
  const shownHistory = showAll ? history : history.slice(0, 6);

  return (
    <Card data-testid="play-rotation">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center justify-between gap-2 text-base">
          <span>{readOnly ? 'Game summary' : 'Play rotation'}</span>
          {!readOnly && (
            <Button type="button" variant="outline" className={cn(TAP, 'gap-1.5 px-3 text-sm')} onClick={onPickPlays} data-testid="pick-plays">
              <ListPlus className="h-4 w-4" aria-hidden />
              {rotation.length === 0 ? 'Pick plays' : `Plays (${rotation.length})`}
            </Button>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {rotation.length > 0 && !readOnly && (
          <ol className="flex flex-wrap gap-1" aria-label="Plays in rotation" data-testid="rotation-list">
            {rotation.map((p, i) => (
              <li key={`${p.id}-${i}`}>
                <button
                  type="button"
                  onClick={() => onJump(i)}
                  aria-current={i === index % rotation.length ? 'true' : undefined}
                  className={cn(
                    'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-sm',
                    i === index % rotation.length ? 'border-primary bg-primary text-primary-foreground' : 'bg-background hover:bg-muted',
                  )}
                >
                  <span className="font-mono text-xs opacity-70">{i + 1}</span>
                  <span className="max-w-[10rem] truncate">{p.name}</span>
                </button>
              </li>
            ))}
          </ol>
        )}

        {!awaiting && !readOnly && (
          <Button type="button" variant="outline" className={cn(TAP, 'h-12 w-full text-base font-semibold')} onClick={onBreak} data-testid="break">
            {pat
              ? 'Break: the try'
              : ours
                ? upNext ? `Break: ${upNext.name}` : 'Break'
                : 'Break: their play'}
          </Button>
        )}

        {awaiting && !readOnly && (
          <div className="space-y-2" data-testid="result-buttons">
            <p className="text-sm font-medium">
              {pat ? 'How did the try go?' : `${ours && upNext ? upNext.name : 'The play'}: what happened?`}
            </p>
            {pat ? (
              <div className="grid grid-cols-3 gap-2">
                <Button type="button" className={cn(TAP, 'text-base')} onClick={() => onResult({ kind: 'pat', points: 1 })} data-testid="result-pat1">Good, 1 point</Button>
                <Button type="button" className={cn(TAP, 'text-base')} onClick={() => onResult({ kind: 'pat', points: 2 })} data-testid="result-pat2">Good, 2 points</Button>
                <Button type="button" variant="outline" className={cn(TAP, 'text-base')} onClick={() => onResult({ kind: 'pat', points: 0 })} data-testid="result-pat0">No good</Button>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-1" data-testid="yards">
                  <span className="mr-1 text-xs text-muted-foreground">Yards for a gain or loss</span>
                  <Button type="button" variant="outline" className={cn(TAP, 'px-0')} onClick={() => setYards((y) => Math.max(0, y - 1))} aria-label="One less yard"><Minus className="h-4 w-4" aria-hidden /></Button>
                  <span className="w-10 text-center font-mono text-lg font-semibold tabular-nums" data-testid="yards-value">{yards}</span>
                  <Button type="button" variant="outline" className={cn(TAP, 'px-0')} onClick={() => setYards((y) => Math.min(50, y + 1))} aria-label="One more yard"><Plus className="h-4 w-4" aria-hidden /></Button>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <Button type="button" className={cn(TAP, 'text-base')} onClick={() => onResult({ kind: 'gain', yards })} data-testid="result-gain">Gain +{yards}</Button>
                  <Button type="button" variant="outline" className={cn(TAP, 'text-base')} onClick={() => onResult({ kind: 'loss', yards })} data-testid="result-loss">Loss -{yards}</Button>
                  <Button type="button" variant="outline" className={cn(TAP, 'text-base')} onClick={() => onResult({ kind: 'incomplete' })} data-testid="result-incomplete">Incomplete</Button>
                  <Button type="button" className={cn(TAP, 'bg-green-600 text-base text-white hover:bg-green-700')} onClick={() => onResult({ kind: 'td' })} data-testid="result-td">Touchdown</Button>
                  <Button type="button" variant="destructive" className={cn(TAP, 'text-base')} onClick={() => onResult({ kind: 'turnover' })} data-testid="result-turnover">Interception</Button>
                  <Button type="button" variant="outline" className={cn(TAP, 'border-amber-500 text-base')} onClick={() => onResult({ kind: 'flag' })} data-testid="result-flag">Flag</Button>
                </div>
              </>
            )}
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">History</h3>
          {!readOnly && (
            <Button type="button" variant="ghost" className={cn(TAP, 'gap-1.5 px-3 text-sm')} onClick={onUndo} disabled={!canUndo} data-testid="undo">
              <Undo2 className="h-4 w-4" aria-hidden /> Undo last
            </Button>
          )}
        </div>
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing logged yet. Tap End play, or Break and then the result.</p>
        ) : (
          <>
            <ol className="divide-y rounded-md border text-sm" data-testid="history">
              {shownHistory.map((e) => (
                <li key={e.id} className="flex flex-col gap-0.5 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                  <span className="min-w-0 truncate"><span className="font-medium">{e.playName}</span> <span className="text-muted-foreground">{e.situation}</span></span>
                  <span className={cn('shrink-0 font-semibold', e.result === 'td' && 'text-green-700', e.result === 'turnover' && 'text-destructive')}>{resultText(e)}</span>
                </li>
              ))}
            </ol>
            {history.length > 6 && (
              <Button type="button" variant="ghost" className={cn(TAP, 'w-full text-sm')} onClick={() => setShowAll((v) => !v)}>
                {showAll ? 'Show fewer' : `Show all ${history.length}`}
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
