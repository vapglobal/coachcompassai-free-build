import type { DownNumber } from '@/types/playCalling';
import { distanceToLine } from './engine';
import type { GameState, PlayResultKind, ResolvedRuleSet } from './types';

/**
 * Live game tracking: the starting state, what a logged play does to the state, and the play history.
 * Pure functions; src/hooks/useLiveGame.ts keeps the result on the device.
 */

export function initialGameState(sport: string, ruleSet?: Pick<ResolvedRuleSet, 'field'> | null): GameState {
  const start = ruleSet?.field.possessionStart ?? 5;
  return {
    sport,
    down: 1,
    distance: ruleSet ? distanceToLine(start, ruleSet) : 25 - start,
    fieldPosition: start,
    half: 1,
    timeRemaining: 12 * 60,
    ourScore: 0,
    opponentScore: 0,
    timeoutsRemaining: 1,
    blitzUsedThisDrive: false,
    possession: 'offense',
    playInDrive: 1,
    phase: 'scrimmage',
    lastResult: null,
    division: null,
  };
}

export interface PlayResult {
  kind: PlayResultKind;
  /** Yards for a gain or a loss. */
  yards?: number;
  /** Points for the try after a touchdown: 0 (no good), 1 or 2. */
  points?: number;
}

export interface PlayLogEntry {
  id: string;
  at: string;
  playId: string | null;
  playName: string;
  result: PlayResultKind;
  yards: number;
  /** "3rd and 8 at Opp 20, we have the ball" style label of where the play started. */
  situation: string;
}

export function ordinal(down: number): string {
  return ['', '1st', '2nd', '3rd', '4th'][down] ?? `${down}th`;
}

export function positionLabel(fieldPosition: number, playingYards = 50): string {
  const mid = playingYards / 2;
  if (fieldPosition === mid) return 'Midfield';
  return fieldPosition < mid ? `Own ${fieldPosition}` : `Opp ${playingYards - fieldPosition}`;
}

export function situationLabel(state: GameState, ruleSet: Pick<ResolvedRuleSet, 'field'>): string {
  if (state.phase === 'pat') return `${state.possession === 'offense' ? 'Our' : 'Their'} extra point try`;
  return `${ordinal(state.down)} and ${state.distance} at ${positionLabel(state.fieldPosition, ruleSet.field.playingYards)}, ${state.possession === 'offense' ? 'we have the ball' : 'they have the ball'}`;
}

/** Moves the ball to a spot and re-derives the distance to the next first-down line. */
export function moveBall(state: GameState, fieldPosition: number, ruleSet: Pick<ResolvedRuleSet, 'field'>): GameState {
  const pos = Math.min(ruleSet.field.playingYards, Math.max(0, Math.round(fieldPosition)));
  return { ...state, fieldPosition: pos, distance: distanceToLine(pos, ruleSet) };
}

/** The other team gets the ball at the league start spot. */
function flip(state: GameState, ruleSet: Pick<ResolvedRuleSet, 'field'>, lastResult: PlayResultKind): GameState {
  const start = ruleSet.field.possessionStart;
  return {
    ...state,
    possession: state.possession === 'offense' ? 'defense' : 'offense',
    fieldPosition: start,
    distance: distanceToLine(start, ruleSet),
    down: 1,
    playInDrive: 1,
    blitzUsedThisDrive: false,
    phase: 'scrimmage',
    lastResult,
  };
}

/** Our offense takes the field: first down at the league start spot. No change when we already have the ball in open play. */
export function takePossession(state: GameState, ruleSet: Pick<ResolvedRuleSet, 'field'>): GameState {
  if (state.possession === 'offense' && state.phase === 'scrimmage') return state;
  const start = ruleSet.field.possessionStart;
  return {
    ...state,
    possession: 'offense',
    fieldPosition: start,
    distance: distanceToLine(start, ruleSet),
    down: 1,
    playInDrive: 1,
    blitzUsedThisDrive: false,
    phase: 'scrimmage',
  };
}

function addPoints(state: GameState, points: number): GameState {
  return state.possession === 'offense'
    ? { ...state, ourScore: state.ourScore + points }
    : { ...state, opponentScore: state.opponentScore + points };
}

/** What logging a play does: down, distance, ball spot, score and who has the ball. */
export function applyResult(state: GameState, result: PlayResult, ruleSet: Pick<ResolvedRuleSet, 'field'>): GameState {
  const { playingYards } = ruleSet.field;
  const yards = Math.max(0, Math.round(result.yards ?? 0));

  if (state.phase === 'pat') {
    const scored = addPoints(state, result.points ?? 0);
    return flip(scored, ruleSet, 'pat');
  }

  switch (result.kind) {
    case 'td': {
      const scored = addPoints(state, 6);
      return { ...scored, phase: 'pat', fieldPosition: playingYards - 5, distance: 5, down: 1, lastResult: 'td' };
    }
    case 'turnover':
      return flip(state, ruleSet, 'turnover');
    case 'flag':
      return { ...state, lastResult: 'flag' };
    case 'played':
      // End play with no result: only the play count moves; down, ball and score are the coach's to set.
      return { ...state, playInDrive: state.playInDrive + 1 };
    case 'gain': {
      const pos = Math.min(playingYards, state.fieldPosition + yards);
      if (pos >= playingYards) return applyResult({ ...state, fieldPosition: pos }, { kind: 'td' }, ruleSet);
      if (yards >= state.distance) {
        return { ...state, fieldPosition: pos, down: 1, distance: distanceToLine(pos, ruleSet), playInDrive: state.playInDrive + 1, lastResult: 'gain' };
      }
      return nextDown({ ...state, fieldPosition: pos, distance: state.distance - yards, lastResult: 'gain' }, ruleSet, 'gain');
    }
    case 'loss': {
      const pos = Math.max(0, state.fieldPosition - yards);
      return nextDown({ ...state, fieldPosition: pos, distance: state.distance + (state.fieldPosition - pos), lastResult: 'loss' }, ruleSet, 'loss');
    }
    case 'incomplete':
      return nextDown({ ...state, lastResult: 'incomplete' }, ruleSet, 'incomplete');
    default:
      return state;
  }
}

function nextDown(state: GameState, ruleSet: Pick<ResolvedRuleSet, 'field'>, kind: PlayResultKind): GameState {
  const down = state.down + 1;
  if (down > ruleSet.field.downs) return flip(state, ruleSet, kind);
  return { ...state, down: down as DownNumber, playInDrive: state.playInDrive + 1 };
}

export function newLogEntry(
  state: GameState,
  ruleSet: Pick<ResolvedRuleSet, 'field'>,
  play: { id: string | null; name: string } | null,
  result: PlayResult,
  idSeed: number,
): PlayLogEntry {
  return {
    id: `log-${idSeed}`,
    at: new Date(idSeed).toISOString(),
    playId: play?.id ?? null,
    playName: play?.name ?? 'Unlisted play',
    result: result.kind,
    yards: result.kind === 'gain' || result.kind === 'loss' ? Math.max(0, Math.round(result.yards ?? 0)) : 0,
    situation: situationLabel(state, ruleSet),
  };
}
