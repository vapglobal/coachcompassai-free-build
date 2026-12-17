/**
 * The CoachCompass palette, taken from the app icon: hot pink C (#ff1491 = hsl 328 100% 54%), the plum icon tile
 * and launch screen (#361123), and the gold compass needle (#fbbf24). Launch screen, splash, header and buttons all
 * derive from these, so a coach never sees blue, purple and pink in the first minute.
 */
export const BRAND_PRIMARY = '#ff1491';
export const BRAND_TILE = '#361123';
export const BRAND_GOLD = '#fbbf24';

export const BRAND_TEAM_COLORS = {
  primary_color: BRAND_PRIMARY,
  secondary_color: BRAND_TILE,
  accent_color: BRAND_GOLD,
} as const;

/**
 * Colours a team never chose: the old database default (blue) that every team created through the app got.
 * A team with these keeps the brand palette instead of turning the app blue after setup.
 */
const UNCHOSEN_PRIMARY = new Set(['#2563eb', '#5b21b6']);

export function isUnchosenTeamPrimary(hex: string | null | undefined): boolean {
  return !hex || UNCHOSEN_PRIMARY.has(hex.trim().toLowerCase());
}
