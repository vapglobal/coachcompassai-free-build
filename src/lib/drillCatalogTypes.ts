/**
 * Shared types for the searchable drill catalog and the practice plan builder.
 * Pure types and small constants only, so data files can import this without cycles.
 */
import type { Drill } from '@/lib/drills';

export type SportId = 'flag_football' | 'basketball' | 'baseball' | 'soccer' | 'lacrosse';

export const SPORTS: Array<{ id: SportId; label: string }> = [
  { id: 'flag_football', label: 'Flag football' },
  { id: 'basketball', label: 'Basketball' },
  { id: 'baseball', label: 'Baseball' },
  { id: 'soccer', label: 'Soccer' },
  { id: 'lacrosse', label: 'Lacrosse' },
];

export type SkillId =
  | 'warmup' | 'stretching' | 'agility' | 'passing' | 'catching' | 'route-running' | 'flag-pulling' | 'defense'
  | 'dribbling' | 'shooting' | 'throwing' | 'fielding' | 'hitting' | 'baserunning' | 'ground-balls'
  | 'game' | 'cooldown';

export const SKILLS: Array<{ id: SkillId; label: string }> = [
  { id: 'warmup', label: 'Warm-up' },
  { id: 'stretching', label: 'Stretching' },
  { id: 'agility', label: 'Agility and footwork' },
  { id: 'passing', label: 'Passing' },
  { id: 'catching', label: 'Catching' },
  { id: 'route-running', label: 'Route running' },
  { id: 'flag-pulling', label: 'Flag pulling' },
  { id: 'defense', label: 'Defense' },
  { id: 'dribbling', label: 'Dribbling' },
  { id: 'shooting', label: 'Shooting' },
  { id: 'throwing', label: 'Throwing' },
  { id: 'fielding', label: 'Fielding' },
  { id: 'hitting', label: 'Hitting' },
  { id: 'baserunning', label: 'Baserunning' },
  { id: 'ground-balls', label: 'Ground balls' },
  { id: 'game', label: 'Game-like play' },
  { id: 'cooldown', label: 'Cool-down' },
];

/** Skills that are fixed blocks of a session rather than something a coach weights up or down. */
export const BLOCK_SKILLS: SkillId[] = ['warmup', 'stretching', 'game', 'cooldown'];

export const LEVELS = ['beginner', 'developing', 'advanced'] as const;
export type LevelId = (typeof LEVELS)[number];
export const LEVEL_LABELS: Record<LevelId, string> = { beginner: 'Beginner', developing: 'Developing', advanced: 'Advanced' };

export const AGE_LABELS = { '5-7': 'Ages 5-7', '8-10': 'Ages 8-10', '11-14': 'Ages 11-14', all: 'All ages' } as const;
export type AgeId = keyof typeof AGE_LABELS;

export type PlanTier = 'free' | 'coach' | 'club';
export const PLAN_TIER_LABELS: Record<PlanTier, string> = { free: 'Free', coach: 'Coach plan', club: 'Club plan' };

/** One drill as the search, print and plan features see it. */
export interface CatalogDrill {
  id: string;
  name: string;
  /** 'all' = works for every sport (matches any sport filter). */
  sport: SportId | 'all';
  skill: SkillId;
  ageBand: AgeId;
  level: LevelId;
  minutes: number;
  /** "3 rounds each side", "2 sets of 8 throws" ... */
  reps: string;
  /** One sentence: what the players get better at. */
  goal: string;
  /** Short plain-language explanation of the drill, 1-2 sentences. */
  explanation: string;
  /** Plain gear names ("cones", "ball", "agility ladder"). Empty array = no gear. */
  equipment: string[];
  /** Ordered steps a coach reads out. */
  steps: string[];
  coachingPoints: string[];
  /**
   * Short on-screen captions (<= 55 characters each) shown in order while the animation plays,
   * evenly spread across it. 3-5 per drill.
   */
  captions: string[];
  /** Board layout (equipment, players, paths) when the drill has one; drives the print diagram. */
  layout?: Drill;
  custom?: boolean;
  /** A team's own drill that the list may offer to delete. */
  deletable?: boolean;
  /** Where a borrowed idea comes from, shown as a link. */
  source?: { label: string; url: string };
}

/** What a data file provides for a drill that has no board layout. */
export type ExtraDrillSpec = Omit<CatalogDrill, 'layout' | 'custom' | 'deletable' | 'source'>;

/** What a data file provides to add teaching text to one of the 23 layout drills. */
export interface SeedTeaching {
  goal: string;
  explanation: string;
  reps: string;
  captions: string[];
}
