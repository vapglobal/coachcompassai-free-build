import type { GameSituation } from '@/types/playCalling';

/**
 * Situational rule reminders: given where the game stands, which league rules matter right now.
 * Rule sets are data (src/lib/situational/rulesets/<league-slug>.json); the engine in engine.ts only
 * interprets them, so a new league or a rule change never touches component code.
 */

export type Severity = 'info' | 'must';

/**
 * What the last logged play was, so rules can fire on "after a touchdown" or "after a flag".
 * 'played' = the coach ended the play without saying how it went (End play): the rotation moves on,
 * the down, the ball and the score stay as they are.
 */
export type PlayResultKind = 'gain' | 'loss' | 'incomplete' | 'td' | 'turnover' | 'flag' | 'pat' | 'played';

/**
 * Game state. Extends the existing GameSituation (down, distance, fieldPosition 0-50 where 50 is the
 * opponent goal line, half, timeRemaining in seconds left in the half, scores, timeouts, blitz used)
 * with what the rule engine also needs. fieldPosition is always measured for the team with the ball.
 */
export interface GameState extends GameSituation {
  sport: string;
  /** 'offense' = our team has the ball. */
  possession: 'offense' | 'defense';
  /** 1-based play number inside the current drive. */
  playInDrive: number;
  /** 'pat' = the try after a touchdown. */
  phase: 'scrimmage' | 'pat';
  lastResult: PlayResultKind | null;
  /** League division id (such as "spark") derived from the team grade, when the league has divisions. */
  division: string | null;
}

export type FactName =
  | 'down' | 'distance' | 'fieldPosition' | 'yardsToGoal' | 'zone' | 'half' | 'timeRemaining'
  | 'lead' | 'possession' | 'playInDrive' | 'phase' | 'lastResult' | 'division' | 'timeoutsRemaining'
  | 'blitzUsedThisDrive' | 'beforeMidfield';

export type Operator = 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'has' | 'between';

export type Condition =
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition }
  | { fact: FactName; op?: Operator; value: unknown };

export interface RuleSource {
  /** Rule unit id in the platform league library, when the rule came from one. */
  unit?: number;
  /** Page of the league rulebook or web page. */
  page?: number;
  /** Which document the rule is quoted from. */
  doc?: string;
}

export interface SituationalRule {
  id: string;
  severity: Severity;
  /** Short label for the chip. */
  title: string;
  /** One line, plain words. Placeholders: {lead} {down} {yardsToGoal} {timeLeft} {league}. */
  message: string;
  when: Condition;
  tags: string[];
  /** Lower first among rules of the same severity. */
  priority?: number;
  /** Show only once per drive / half / game (the screen remembers what it already showed). */
  once?: 'drive' | 'half' | 'game';
  source?: RuleSource;
}

/** A band of the field, in whole yards of fieldPosition, both ends inclusive. */
export interface FieldZone {
  id: string;
  label: string;
  from: number;
  to: number;
}

export interface Division {
  id: string;
  label: string;
  /** School grades the division covers (inclusive). */
  grades: [number, number];
}

export interface RuleSetField {
  /** Playing field length in yards (end zones not counted). */
  playingYards: number;
  /** fieldPosition lines the offense must reach for a new set of downs, ascending. */
  firstDownLines: number[];
  /** Where a new possession starts (yards from its own goal line). */
  possessionStart: number;
  downs: number;
  zones: FieldZone[];
}

export interface SituationalRuleSet {
  slug: string;
  name: string;
  sport: string;
  /** 'league' = the league's own rules. 'reference' = NFL FLAG style rules shown as a reference. */
  basis: 'league' | 'reference';
  season: string | null;
  tags: string[];
  /** Another rule set (by slug) whose field, divisions and rules this one reuses as a reference. */
  inherits?: string;
  note?: string;
  divisions?: Division[];
  /** Only what differs from the defaults (50-yard field, first downs at midfield and the goal, 4 downs). */
  field?: Partial<RuleSetField>;
  rules: SituationalRule[];
}

/** A rule set with `inherits` resolved: every field is filled. */
export interface ResolvedRuleSet extends Omit<SituationalRuleSet, 'field' | 'divisions'> {
  field: RuleSetField;
  divisions: Division[];
  /** League the rules were borrowed from, when `basis` is 'reference' because of `inherits`. */
  referenceFrom: string | null;
}

export interface Reminder {
  id: string;
  ruleSet: string;
  severity: Severity;
  title: string;
  message: string;
  tags: string[];
  source?: RuleSource;
  basis: 'league' | 'reference';
  once?: 'drive' | 'half' | 'game';
}
