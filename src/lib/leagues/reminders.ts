import type { RuleUnit } from './types';

/**
 * Rule reminders: given where the coach is (Whiteboard, Game Day, drills, plan builder) pick the
 * league rule units whose tags match and boil each down to one line.
 */
export type ReminderSurface = 'whiteboard' | 'gameday' | 'drill' | 'plan' | 'gameplan';

export interface ReminderContext {
  surface: ReminderSurface;
  /** which side of the ball the coach is designing */
  side?: 'offense' | 'defense';
  /** red_zone = inside the no-run zone area */
  zone?: 'red_zone' | 'midfield' | 'open';
  /** live score difference (positive = our lead) for Game Day */
  leadPoints?: number | null;
  /** team grade or age text, e.g. "3rd-4th grade (5v5)" or "U10" */
  grade?: string | null;
  /** drill category or title words, used to pick the rule tags a drill teaches */
  drillText?: string | null;
  /** how many reminders to show at most */
  limit?: number;
}

export interface Reminder {
  unit: RuleUnit;
  tag: string;
  /** one-line rule text */
  line: string;
  /** a threshold in the line (such as "21+ point lead") is met right now */
  applies: boolean;
}

/** Sentence patterns that identify the line a tag is about. */
const TAG_PATTERNS: Record<string, RegExp> = {
  no_run_zone: /no[\s-]?run|running plays? (are )?not allowed|must be passed|cannot (directly )?run|not allowed to run/i,
  blitz: /blitz/i,
  rushing: /\brush(er|ers|ing)?\b/i,
  qb_run: /quarterback|\bqb\b/i,
  handoff: /hand[\s-]?off/i,
  mercy_rule: /mercy|point lead|lead of|run(ning)? clock/i,
  game_length: /\bminutes?\b|\bmin\b|halves|half\b|quarters?/i,
  timeouts: /time[\s-]?outs?/i,
  players_on_field: /\bplayers?\b.*\b(field|team|court|side)\b|\b\d+\s?v\s?\d+\b|\b\d+\s?(vs|on)\s?\d+\b/i,
  substitution: /substitut/i,
  flag_pull: /\bflags?\b/i,
  contact: /contact|block|push|tackl/i,
  overtime: /overtime|tie\b|tied/i,
  scoring: /points?\b|touchdown|\bpat\b/i,
  safety: /safety|injur|helmet|concuss/i,
  penalties: /penalt|foul|yards?\b/i,
  field_size: /\byards?\b|\bfeet\b|field/i,
  equipment: /equipment|belt|flag|cleats|mouth/i,
  eligibility: /eligib|age|grade/i,
  sportsmanship: /sportsmanship|conduct/i,
  downs_possession: /downs?|possession|first down/i,
  defense_rules: /defen[sc]e/i,
  offense_rules: /offen[sc]e/i,
};

const SURFACE_TAGS: Record<string, string[]> = {
  'whiteboard:offense': ['no_run_zone', 'qb_run', 'mercy_rule'],
  'whiteboard:defense': ['blitz', 'rushing', 'defense_rules'],
  gameday: ['mercy_rule', 'game_length', 'timeouts', 'players_on_field', 'overtime'],
  gameplan: ['mercy_rule', 'no_run_zone', 'blitz', 'timeouts', 'overtime'],
  plan: ['substitution', 'flag_pull', 'contact', 'players_on_field'],
};

const DRILL_KEYWORDS: Array<[RegExp, string]> = [
  [/flag|pull|tag|chase|pursuit/i, 'flag_pull'],
  [/rush|blitz|pass rush/i, 'rushing'],
  [/block|contact|bump|press|box.?out|screen/i, 'contact'],
  [/handoff|hand-off|exchange|ball security/i, 'handoff'],
  [/sub|rotation|line change|shift/i, 'substitution'],
  [/qb|quarterback|snap|center/i, 'qb_run'],
  [/scrimmage|game|situation|red zone|scoring/i, 'no_run_zone'],
];

/** Rule tags in priority order for where the coach is right now. */
export function contextTags(ctx: ReminderContext): string[] {
  if (ctx.surface === 'whiteboard') {
    const base = SURFACE_TAGS[`whiteboard:${ctx.side ?? 'offense'}`];
    if (ctx.side !== 'defense' && ctx.zone === 'red_zone') return ['no_run_zone', ...base.filter((t) => t !== 'no_run_zone')];
    return base;
  }
  if (ctx.surface === 'drill') {
    const text = ctx.drillText ?? '';
    const tags = DRILL_KEYWORDS.filter(([re]) => re.test(text)).map(([, t]) => t);
    return [...new Set([...tags, 'safety', 'substitution'])];
  }
  return SURFACE_TAGS[ctx.surface] ?? [];
}

/** Patterns that state the rule itself (not just mention the topic). Used to rank statements. */
const STRONG_PATTERNS: Record<string, RegExp> = {
  no_run_zone: /(running|run) plays? (are )?not allowed|must be passed|cannot (directly )?run the ball|not allowed to run|all plays must (result in )?(be )?a forward pass/i,
  qb_run: /(quarterback|qb)[^.]{0,80}(cannot|can not|may not|not allowed|can't)[^.]{0,40}(run|rush)/i,
  blitz: /blitz(er|ers)?[^.]{0,80}(once|only one|one player|yards)|(once|one)[^.]{0,30}blitz/i,
  mercy_rule: /\d+\s*\+?\s*point lead/i,
  timeouts: /(one|1|two|2)\s+(\d+[- ]second\s+)?time[\s-]?outs?|time[\s-]?outs? per (half|game|set)/i,
  game_length: /\d+[- ]minute (halves|quarters|periods)|two \d+[- ]minute|halves? (are|of) \d+/i,
  substitution: /substitut\w+ (may|can|must|are)/i,
  flag_pull: /flags? (must|may|can|belt)|pull(ing)? (a |the )?flag/i,
};

/** Split a rule unit into short statements. */
export function splitStatements(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+(?=[A-Z0-9'"‘“])|\s•\s?|•\s?|\s(?=\d{1,2}\.\s+[A-Z])/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12);
}

function usable(statement: string): boolean {
  if (statement.length < 25 || statement.length > 320) return false;
  if (statement.split(/\s+/).length < 5) return false;
  if (/\?\s*$/.test(statement) || /^questions? from/i.test(statement)) return false;
  return true;
}

export interface Statement { text: string; score: number }

/** The statement in `text` that best fits `tag` (and its ranking score), trimmed to `max` characters. */
export function bestStatementScored(text: string, tag: string, max = 170): Statement | null {
  const re = TAG_PATTERNS[tag];
  if (!re) return null;
  const strong = STRONG_PATTERNS[tag];
  let best: Statement | null = null;
  for (const raw of splitStatements(text)) {
    if (!usable(raw) || !re.test(raw)) continue;
    const score = (strong?.test(raw) ? 10 : 0) + 5 - Math.min(4, raw.length / 80);
    if (!best || score > best.score) {
      const clean = raw.replace(/^[-•*\s]+/, '').replace(/^\d{1,2}\.\s+/, '');
      best = { text: clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean, score };
    }
  }
  return best;
}

/** The one statement in `text` that best fits `tag`, trimmed to `max` characters; null when none. */
export function bestStatement(text: string, tag: string, max = 170): string | null {
  return bestStatementScored(text, tag, max)?.text ?? null;
}

function numbers(s: string): number[] {
  return (s.match(/\d+/g) ?? []).map(Number);
}

/** True when a unit's age group (or no age group) fits the team's grade or age text. */
export function ageFits(unitAge: string | null, grade: string | null | undefined): boolean {
  if (!unitAge || !grade) return true;
  const u = numbers(unitAge);
  const g = numbers(grade);
  if (u.length === 0 || g.length === 0) return true;
  const gradeIsAge = /^\s*u\s*\d+/i.test(grade);
  const unitIsAge = /\bu\s*\d+|ages?/i.test(unitAge);
  if (gradeIsAge !== unitIsAge) return true; // grades vs ages cannot be compared: do not hide the rule
  const range = unitAge.match(/(\d+)\s*[-–to]+\s*(\d+)/);
  if (range) {
    const [lo, hi] = [Number(range[1]), Number(range[2])];
    return g.some((n) => n >= lo && n <= hi);
  }
  if (/\bu\s*\d+/i.test(unitAge)) return g.some((n) => n <= u[0]);
  return g.some((n) => u.includes(n));
}

/** "21+ point lead" in a line: the lead at which it starts to apply. */
export function leadThreshold(line: string): number | null {
  const m = line.match(/(\d{1,2})\s*\+?\s*(?:or more\s*)?(?:point|pt)s?\s*(?:lead|ahead|difference|margin)/i)
    ?? line.match(/lead\s*(?:of|by)\s*(\d{1,2})/i);
  return m ? Number(m[1]) : null;
}

export function pickReminders(units: RuleUnit[], ctx: ReminderContext): Reminder[] {
  const limit = ctx.limit ?? 3;
  const out: Reminder[] = [];
  const seen = new Set<string>();
  for (const tag of contextTags(ctx)) {
    if (out.length >= limit) break;
    const strong = STRONG_PATTERNS[tag];
    const candidates: Array<{ unit: RuleUnit; line: string; rank: number }> = [];
    for (const unit of units) {
      const tagged = unit.tags.includes(tag);
      // Auto-tagging is regex based and misses rules buried in long units, so a unit that states
      // the rule outright counts even when it carries a different tag.
      if (!tagged && !(strong && strong.test(unit.text))) continue;
      if (!ageFits(unit.age, ctx.grade)) continue;
      const st = bestStatementScored(unit.text, tag);
      if (!st || (!tagged && st.score < 10)) continue;
      candidates.push({ unit, line: st.text, rank: -st.score * 100 + (unit.page ?? 1) });
    }
    candidates.sort((a, b) => a.rank - b.rank || a.unit.id - b.unit.id);
    const pick = candidates.find((c) => !seen.has(c.line.toLowerCase()));
    if (!pick) continue;
    seen.add(pick.line.toLowerCase());
    const threshold = leadThreshold(pick.line);
    out.push({
      unit: pick.unit,
      tag,
      line: pick.line,
      applies: threshold != null && ctx.leadPoints != null && ctx.leadPoints >= threshold,
    });
  }
  // A rule that applies right now goes first.
  return out.sort((a, b) => Number(b.applies) - Number(a.applies));
}
