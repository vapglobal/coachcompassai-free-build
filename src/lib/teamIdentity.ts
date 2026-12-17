/**
 * Team identity: three colours, an optional logo and a short display name, per team.
 *
 * Stored in the columns the `teams` table already has (primary_color, secondary_color, accent_color,
 * logo_url, short_name), so no schema change is needed. Demo mode never writes to the database: there the
 * choice is kept on this device under `coachcompass:demo:team-identity`.
 */
import { COLOR_WORDS, TEAM_PALETTES, type TeamPalette } from '@/data/teamPalettes';
import { BRAND_TEAM_COLORS, isUnchosenTeamPrimary } from '@/lib/brandColors';
import { isDemoMode } from '@/lib/demoTeam';
import { colorDistance, luminance, normalizeHex } from '@/lib/teamIdentityColor';

export interface TeamColors {
  primary: string;
  secondary: string;
  accent: string;
}

export interface TeamIdentity extends TeamColors {
  logoUrl: string | null;
  /** Short name shown on chips and printouts, for example "BRONCOS". */
  displayName: string;
}

export interface TeamIdentitySource {
  id?: string;
  name?: string | null;
  short_name?: string | null;
  logo_url?: string | null;
  primary_color?: string | null;
  secondary_color?: string | null;
  accent_color?: string | null;
}

export const DEFAULT_COLORS: TeamColors = {
  primary: BRAND_TEAM_COLORS.primary_color,
  secondary: BRAND_TEAM_COLORS.secondary_color,
  accent: BRAND_TEAM_COLORS.accent_color,
};

export const TEAM_IDENTITY_EVENT = 'teamIdentityChange';
export const DISPLAY_NAME_MAX = 10;

/** True when the colours are the CoachCompass defaults (or the old database default a team never chose). */
export function isDefaultColors(colors: Pick<TeamColors, 'primary'>): boolean {
  const primary = normalizeHex(colors.primary);
  return !primary || primary === DEFAULT_COLORS.primary || isUnchosenTeamPrimary(primary);
}

export function sanitizeColors(input: Partial<TeamColors> | null | undefined, fallback: TeamColors = DEFAULT_COLORS): TeamColors {
  return {
    primary: normalizeHex(input?.primary) ?? fallback.primary,
    secondary: normalizeHex(input?.secondary) ?? fallback.secondary,
    accent: normalizeHex(input?.accent) ?? fallback.accent,
  };
}

/** The identity saved on the team row. A team that never picked colours gets the CoachCompass palette. */
export function identityFromTeam(team: TeamIdentitySource | null | undefined): TeamIdentity {
  const chosen = !!team && !isUnchosenTeamPrimary(team.primary_color);
  const colors = chosen
    ? sanitizeColors({ primary: team.primary_color ?? undefined, secondary: team.secondary_color ?? undefined, accent: team.accent_color ?? undefined })
    : DEFAULT_COLORS;
  return {
    ...colors,
    logoUrl: team?.logo_url || null,
    displayName: (team?.short_name || team?.name || '').trim(),
  };
}

export function paletteColors(palette: TeamPalette): TeamColors {
  return { primary: palette.primary, secondary: palette.secondary, accent: palette.accent ?? palette.secondary };
}

export const paletteSwatches = (palette: TeamPalette): string[] =>
  [palette.primary, palette.secondary, ...(palette.accent ? [palette.accent] : [])];

// ------------------------------------------------------------------ search
export interface PaletteMatch {
  palette: TeamPalette;
  score: number;
  /** The mascot word that matched, when the search was by mascot. */
  mascot?: string;
}

const STOP_WORDS = new Set(['and', 'the', 'with', 'a', 'an', 'team', 'colors', 'colours', 'color', 'colour', 'our', 'we', 'are', 'is', 'of', 'in', 'jerseys', 'jersey', 'shirts', 'uniforms', 'trim']);

const tokenize = (text: string): string[] =>
  text.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 0 && !STOP_WORDS.has(t));

/** "bronco" and "broncos" are the same word; so are "grey" and "gray". */
const stem = (word: string): string => {
  const w = word === 'gray' ? 'grey' : word;
  return w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w;
};

function tokenScore(token: string, nameWords: string[], mascots: string[]): { score: number; mascot?: string } {
  const t = stem(token);
  let best: { score: number; mascot?: string } = { score: 0 };
  for (const m of mascots) {
    const ms = stem(m);
    const s = ms === t ? 30 : ms.startsWith(t) ? 20 : 0;
    if (s > best.score) best = { score: s, mascot: m };
  }
  nameWords.forEach((word, index) => {
    const ws = stem(word);
    const s = (ws === t ? 10 : ws.startsWith(t) ? 5 : 0) + (ws.startsWith(t) && index === 0 ? 3 : 0);
    if (s > best.score) best = { score: s };
  });
  return best;
}

/**
 * Palettes matching every word typed: a mascot ("broncos"), a colour ("green"), or both ("navy tigers").
 * An empty search lists everything in catalogue order.
 */
export function searchPalettes(query: string, palettes: TeamPalette[] = TEAM_PALETTES): PaletteMatch[] {
  const tokens = tokenize(query);
  if (tokens.length === 0) return palettes.map((palette) => ({ palette, score: 0 }));
  const out: Array<PaletteMatch & { index: number }> = [];
  palettes.forEach((palette, index) => {
    const nameWords = tokenize(palette.name);
    let score = 0;
    let mascot: string | undefined;
    for (const token of tokens) {
      const hit = tokenScore(token, nameWords, palette.mascots);
      if (hit.score === 0) return;
      score += hit.score;
      mascot = mascot ?? hit.mascot;
    }
    out.push({ palette, score, mascot, index });
  });
  return out.sort((a, b) => b.score - a.score || a.index - b.index).map(({ palette, score, mascot }) => ({ palette, score, ...(mascot ? { mascot } : {}) }));
}

// ------------------------------------------------------------------ describe it
export interface DescribedColor { word: string; hex: string }

const COLOR_PHRASES = Object.keys(COLOR_WORDS).sort((a, b) => b.split(' ').length - a.split(' ').length || b.length - a.length);
const MASCOT_STEMS = new Set(TEAM_PALETTES.flatMap((p) => p.mascots.map(stem)));

/** Colour words in the order they appear in the text, longest phrase first ("forest green" before "green"). */
export function extractColorWords(text: string): DescribedColor[] {
  const words = text.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const found: DescribedColor[] = [];
  for (let i = 0; i < words.length; i += 1) {
    const phrase = COLOR_PHRASES.find((candidate) => {
      const parts = candidate.split(' ');
      return parts.every((part, offset) => words[i + offset] === part);
    });
    if (!phrase) continue;
    const hex = COLOR_WORDS[phrase];
    if (!found.some((f) => f.hex === hex)) found.push({ word: phrase, hex });
    i += phrase.split(' ').length - 1;
  }
  return found;
}

export interface DescribeResult {
  /** The colour words that were understood, in order. */
  colors: DescribedColor[];
  /** A palette built straight from those words; null when no colour word was found. */
  custom: TeamColors | null;
  /** The closest curated palettes, best first. */
  matches: PaletteMatch[];
}

/**
 * Maps free text ("dark green jerseys with yellow trim, we are the Ducks") to palettes by its colour and
 * mascot words. Plain word matching and colour distance: the same text always gives the same answer and
 * nothing is sent anywhere.
 */
export function describeToPalettes(text: string, limit = 6, palettes: TeamPalette[] = TEAM_PALETTES): DescribeResult {
  const colors = extractColorWords(text);
  const mascots = tokenize(text).map(stem).filter((t) => MASCOT_STEMS.has(t));
  if (colors.length === 0) {
    const matches = mascots.length > 0
      ? palettes
        .map((palette, index) => ({ palette, index, mascot: palette.mascots.find((m) => mascots.includes(stem(m))) }))
        .filter((m) => m.mascot)
        .map(({ palette, mascot }) => ({ palette, score: 30, mascot }))
      : [];
    return { colors, custom: null, matches: matches.slice(0, limit) };
  }

  const ranked = palettes.map((palette, index) => {
    const swatches = paletteSwatches(palette);
    let cost = 0.5 * colorDistance(colors[0].hex, palette.primary);
    for (const c of colors) cost += Math.min(...swatches.map((s) => colorDistance(c.hex, s)));
    if (colors.length >= 2) {
      for (const s of swatches) {
        if (Math.min(...colors.map((c) => colorDistance(c.hex, s))) > 25) cost += 15;
      }
    }
    const mascot = palette.mascots.find((m) => mascots.includes(stem(m)));
    if (mascot) cost -= 20;
    return { palette, index, cost, mascot };
  });
  ranked.sort((a, b) => a.cost - b.cost || a.index - b.index);

  const first = colors[0].hex;
  const second = colors[1]?.hex ?? (luminance(first) > 0.6 ? '#111111' : '#ffffff');
  const custom: TeamColors = { primary: first, secondary: second, accent: colors[2]?.hex ?? second };
  return {
    colors,
    custom,
    matches: ranked.slice(0, limit).map(({ palette, cost, mascot }) => ({ palette, score: Math.round(100 - cost), ...(mascot ? { mascot } : {}) })),
  };
}

// ------------------------------------------------------------------ this-device store (demo mode)
const LOCAL_KEY = 'coachcompass:demo:team-identity';

type LocalMap = Record<string, TeamIdentity>;

function readLocal(): LocalMap {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    return parsed && typeof parsed === 'object' ? (parsed as LocalMap) : {};
  } catch {
    return {};
  }
}

function announce(teamId: string): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(TEAM_IDENTITY_EVENT, { detail: { teamId } }));
}

export function loadLocalIdentity(teamId: string): TeamIdentity | null {
  const stored = readLocal()[teamId];
  if (!stored || typeof stored !== 'object') return null;
  return {
    ...sanitizeColors(stored),
    logoUrl: typeof stored.logoUrl === 'string' && stored.logoUrl ? stored.logoUrl : null,
    displayName: typeof stored.displayName === 'string' ? stored.displayName : '',
  };
}

/** Saves the identity on this device only. Returns false when storage is blocked or full. */
export function saveLocalIdentity(teamId: string, identity: TeamIdentity): boolean {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify({ ...readLocal(), [teamId]: identity }));
    announce(teamId);
    return true;
  } catch {
    return false;
  }
}

export function clearLocalIdentity(teamId: string): void {
  try {
    const map = readLocal();
    delete map[teamId];
    localStorage.setItem(LOCAL_KEY, JSON.stringify(map));
  } catch { /* storage blocked: nothing was saved either */ }
  announce(teamId);
}

/** The identity to show: the team row, or in demo mode the choice saved on this device. */
export function resolveTeamIdentity(team: TeamIdentitySource | null | undefined): TeamIdentity {
  const base = identityFromTeam(team);
  if (!team?.id || !isDemoMode()) return base;
  return loadLocalIdentity(team.id) ?? base;
}
