import type {
  Condition, FactName, GameState, Operator, Reminder, ResolvedRuleSet, SituationalRule,
} from './types';

/** Pure functions only: (gameState, ruleSet) -> reminders. No React, no network, no clock. */

export const DEFAULT_FIELD: ResolvedRuleSet['field'] = {
  playingYards: 50,
  firstDownLines: [25, 50],
  possessionStart: 5,
  downs: 4,
  zones: [],
};

export function yardsToGoal(fieldPosition: number, playingYards = 50): number {
  return Math.max(0, playingYards - fieldPosition);
}

/** Ids of the rule set field zones that contain the ball. */
export function zonesAt(fieldPosition: number, ruleSet: Pick<ResolvedRuleSet, 'field'>): string[] {
  return ruleSet.field.zones.filter((z) => fieldPosition >= z.from && fieldPosition <= z.to).map((z) => z.id);
}

/** Yards to the next first-down line ahead of the ball (to the goal when none is left). */
export function distanceToLine(fieldPosition: number, ruleSet: Pick<ResolvedRuleSet, 'field'>): number {
  const lines = [...ruleSet.field.firstDownLines].sort((a, b) => a - b);
  const next = lines.find((l) => l > fieldPosition) ?? ruleSet.field.playingYards;
  return Math.max(1, next - fieldPosition);
}

function factValue(state: GameState, ruleSet: ResolvedRuleSet, fact: FactName): unknown {
  switch (fact) {
    case 'down': return state.down;
    case 'distance': return state.distance;
    case 'fieldPosition': return state.fieldPosition;
    case 'yardsToGoal': return yardsToGoal(state.fieldPosition, ruleSet.field.playingYards);
    case 'zone': return zonesAt(state.fieldPosition, ruleSet);
    case 'half': return state.half;
    case 'timeRemaining': return state.timeRemaining ?? null;
    case 'lead': return state.ourScore - state.opponentScore;
    case 'possession': return state.possession;
    case 'playInDrive': return state.playInDrive;
    case 'phase': return state.phase;
    case 'lastResult': return state.lastResult;
    case 'division': return state.division;
    case 'timeoutsRemaining': return state.timeoutsRemaining;
    case 'blitzUsedThisDrive': return state.blitzUsedThisDrive;
    case 'beforeMidfield': return state.fieldPosition < (ruleSet.field.firstDownLines[0] ?? 25);
    default: return undefined;
  }
}

function compare(actual: unknown, op: Operator, expected: unknown): boolean {
  switch (op) {
    case 'eq': return actual === expected;
    case 'ne': return actual !== expected;
    case 'in': return Array.isArray(expected) && expected.includes(actual as never);
    case 'has': return Array.isArray(actual) && actual.includes(expected as never);
    case 'between': {
      if (typeof actual !== 'number' || !Array.isArray(expected) || expected.length !== 2) return false;
      return actual >= Number(expected[0]) && actual <= Number(expected[1]);
    }
    case 'gt': case 'gte': case 'lt': case 'lte': {
      // A fact that is not known (no clock set, say) never satisfies a numeric condition.
      if (typeof actual !== 'number' || typeof expected !== 'number') return false;
      if (op === 'gt') return actual > expected;
      if (op === 'gte') return actual >= expected;
      if (op === 'lt') return actual < expected;
      return actual <= expected;
    }
    default: return false;
  }
}

export function matches(cond: Condition, state: GameState, ruleSet: ResolvedRuleSet): boolean {
  if ('all' in cond) return cond.all.every((c) => matches(c, state, ruleSet));
  if ('any' in cond) return cond.any.some((c) => matches(c, state, ruleSet));
  if ('not' in cond) return !matches(cond.not, state, ruleSet);
  const actual = factValue(state, ruleSet, cond.fact);
  const op = cond.op ?? (cond.fact === 'zone' ? 'has' : 'eq');
  return compare(actual, op, cond.value);
}

export function formatClock(seconds: number | null | undefined): string {
  if (seconds == null) return '';
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const ORDINAL = ['', '1st', '2nd', '3rd', '4th'];

function fill(template: string, state: GameState, ruleSet: ResolvedRuleSet): string {
  return template
    .replace(/\{lead\}/g, String(Math.abs(state.ourScore - state.opponentScore)))
    .replace(/\{down\}/g, ORDINAL[state.down] ?? String(state.down))
    .replace(/\{yardsToGoal\}/g, String(yardsToGoal(state.fieldPosition, ruleSet.field.playingYards)))
    .replace(/\{timeLeft\}/g, formatClock(state.timeRemaining))
    .replace(/\{league\}/g, ruleSet.name);
}

function toReminder(rule: SituationalRule, state: GameState, ruleSet: ResolvedRuleSet): Reminder {
  return {
    id: `${ruleSet.slug}:${rule.id}`,
    ruleSet: ruleSet.slug,
    severity: rule.severity,
    title: rule.title,
    message: fill(rule.message, state, ruleSet),
    tags: rule.tags,
    source: rule.source,
    basis: ruleSet.basis,
    once: rule.once,
  };
}

/**
 * The reminders that apply to this game state under this rule set: `must` first, then `info`, each
 * ordered by the rule priority and then its position in the file. A rule set for another sport
 * yields nothing.
 */
export function evaluateSituation(state: GameState, ruleSet: ResolvedRuleSet | null | undefined): Reminder[] {
  if (!ruleSet || ruleSet.sport !== state.sport) return [];
  const hits = ruleSet.rules
    .map((rule, order) => ({ rule, order }))
    .filter(({ rule }) => matches(rule.when, state, ruleSet));
  hits.sort((a, b) => {
    if (a.rule.severity !== b.rule.severity) return a.rule.severity === 'must' ? -1 : 1;
    return (a.rule.priority ?? 50) - (b.rule.priority ?? 50) || a.order - b.order;
  });
  return hits.map(({ rule }) => toReminder(rule, state, ruleSet));
}

/** The division a team grade text ("3rd-4th grade", "U10", "5") belongs to, if the league has divisions. */
export function divisionFor(gradeText: string | null | undefined, ruleSet: Pick<ResolvedRuleSet, 'divisions'> | null | undefined): string | null {
  if (!gradeText || !ruleSet || ruleSet.divisions.length === 0) return null;
  const nums = (gradeText.match(/\d+/g) ?? []).map(Number);
  if (nums.length === 0) return null;
  const hit = ruleSet.divisions.find((d) => nums.some((n) => n >= d.grades[0] && n <= d.grades[1]));
  return hit?.id ?? null;
}
