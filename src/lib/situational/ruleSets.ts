import { DEFAULT_FIELD } from './engine';
import type { ResolvedRuleSet, SituationalRuleSet } from './types';

/**
 * Situational rule sets, one JSON file per league in src/lib/situational/rulesets/<league-slug>.json. Adding
 * a league is adding a file: nothing else in the app changes. The slug is the league slug used by the
 * platform league library, so a team's chosen league finds its file.
 */
const files = import.meta.glob('./rulesets/*.json', { eager: true, import: 'default' }) as Record<string, SituationalRuleSet>;

const SETS: Record<string, SituationalRuleSet> = {};
for (const set of Object.values(files)) SETS[set.slug] = set;

/** The set shown as a reference when a league has none of its own. */
export const REFERENCE_SLUG = 'nfl-flag-national';

export function configuredSlugs(): string[] {
  return Object.keys(SETS);
}

export function hasRuleSet(slug: string | null | undefined): boolean {
  return !!slug && Object.prototype.hasOwnProperty.call(SETS, slug);
}

/** A rule set with `inherits` followed and every default filled in; null when the slug is unknown. */
export function resolveRuleSet(slug: string | null | undefined, depth = 0): ResolvedRuleSet | null {
  if (!slug || !hasRuleSet(slug) || depth > 3) return null;
  const base = SETS[slug];
  const parent = base.inherits ? resolveRuleSet(base.inherits, depth + 1) : null;
  const field = {
    ...DEFAULT_FIELD,
    ...(parent?.field ?? {}),
    ...(base.field ?? {}),
  };
  return {
    ...base,
    basis: parent ? 'reference' : base.basis,
    rules: base.rules.length > 0 || !parent ? base.rules : parent.rules,
    divisions: base.divisions ?? parent?.divisions ?? [],
    field,
    referenceFrom: parent ? parent.slug : null,
  };
}

export type RuleSetChoice =
  | { kind: 'league'; ruleSet: ResolvedRuleSet }
  | { kind: 'reference'; ruleSet: ResolvedRuleSet }
  | { kind: 'none'; ruleSet: null };

/**
 * Which rule set drives the reminders for a team: the league own set (or the NFL FLAG reference it
 * follows), otherwise the NFL FLAG reference when the coach turned that on, otherwise nothing.
 */
export function chooseRuleSet(opts: { leagueSlug: string | null | undefined; sport: string; useReference?: boolean }): RuleSetChoice {
  const own = resolveRuleSet(opts.leagueSlug);
  if (own && own.sport === opts.sport) {
    return { kind: own.basis === 'league' ? 'league' : 'reference', ruleSet: own };
  }
  if (opts.useReference) {
    const ref = resolveRuleSet(REFERENCE_SLUG);
    if (ref && ref.sport === opts.sport) return { kind: 'reference', ruleSet: ref };
  }
  return { kind: 'none', ruleSet: null };
}
