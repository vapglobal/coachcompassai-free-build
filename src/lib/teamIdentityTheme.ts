/**
 * Turns a team's colours into the app's CSS variables (see src/index.css), with contrast handled for it:
 * a colour that cannot be read on the current background is lightened or darkened until it reaches 4.5:1,
 * and the text drawn on top of it is white or near-black, whichever can be read.
 *
 * Only the brand tokens change (primary, accent, ring, sidebar primary, glow and gradient). Backgrounds,
 * status colours, Game Day and whiteboard field colours are left alone.
 */
import {
  AA_TEXT, clampToContrast, contrastRatio, hexToHsl, hslToHex, hslTriplet, isAchromatic, readableForeground,
} from '@/lib/teamIdentityColor';
import type { TeamColors } from '@/lib/teamIdentity';

export type ThemeMode = 'dark' | 'light';

/** The lightest surface text sits on in each theme: the card in dark mode, white in light mode. */
export const THEME_SURFACE: Record<ThemeMode, string> = {
  dark: hslToHex({ h: 330, s: 28, l: 9 }),
  light: '#ffffff',
};

export function currentThemeMode(): ThemeMode {
  return typeof document !== 'undefined' && document.documentElement.classList.contains('light') ? 'light' : 'dark';
}

/**
 * The colour that carries the team's look on `surface`. Normally the primary, nudged to 4.5:1. A black, white
 * or grey primary that cannot be read there (black on the dark theme, white on paper) hands over to the first
 * real colour among secondary and accent, so "black and gold" shows gold on dark instead of a grey.
 */
export function brandColorOn(colors: TeamColors, surface: string): string {
  const passes = contrastRatio(colors.primary, surface) >= AA_TEXT;
  if (!passes && isAchromatic(colors.primary)) {
    const alternative = [colors.secondary, colors.accent].find((c) => !isAchromatic(c));
    if (alternative) return clampToContrast(alternative, surface);
  }
  return clampToContrast(colors.primary, surface);
}

export interface ThemeColors {
  primary: string;
  primaryForeground: string;
  accent: string;
  accentForeground: string;
}

export function themeColors(colors: TeamColors, mode: ThemeMode): ThemeColors {
  const surface = THEME_SURFACE[mode];
  const primary = brandColorOn(colors, surface);
  const accent = clampToContrast(colors.accent, surface);
  return { primary, primaryForeground: readableForeground(primary), accent, accentForeground: readableForeground(accent) };
}

const shift = (hex: string, amount: number): string => {
  const hsl = hexToHsl(hex);
  return hslToHex({ ...hsl, l: Math.max(0, Math.min(100, hsl.l + amount)) });
};

/** Every CSS variable a team theme sets. Clearing these returns the app to the CoachCompass palette. */
export const TEAM_THEME_VARS = [
  '--primary', '--primary-foreground', '--accent', '--accent-foreground', '--ring',
  '--sidebar-primary', '--sidebar-primary-foreground', '--sidebar-ring',
  '--team-primary', '--team-secondary', '--team-accent',
  '--pink-glow', '--pink-deep', '--gradient-pink', '--shadow-pink', '--shadow-glow',
] as const;

export function teamThemeVars(colors: TeamColors, mode: ThemeMode): Record<string, string> {
  const t = themeColors(colors, mode);
  const primary = hslTriplet(t.primary);
  const foreground = hslTriplet(t.primaryForeground);
  return {
    '--primary': primary,
    '--primary-foreground': foreground,
    '--accent': hslTriplet(t.accent),
    '--accent-foreground': hslTriplet(t.accentForeground),
    '--ring': primary,
    '--sidebar-primary': primary,
    '--sidebar-primary-foreground': foreground,
    '--sidebar-ring': primary,
    '--team-primary': hslTriplet(colors.primary),
    '--team-secondary': hslTriplet(colors.secondary),
    '--team-accent': hslTriplet(colors.accent),
    '--pink-glow': hslTriplet(shift(t.primary, 6)),
    '--pink-deep': hslTriplet(shift(t.primary, -9)),
    '--gradient-pink': `linear-gradient(135deg, ${t.primary}, ${shift(t.primary, -14)})`,
    '--shadow-pink': `0 4px 30px -4px hsl(${primary} / 0.4)`,
    '--shadow-glow': `0 0 20px hsl(${primary} / 0.5)`,
  };
}

export function applyTeamColors(colors: TeamColors, root: HTMLElement = document.documentElement, mode: ThemeMode = currentThemeMode()): void {
  for (const [name, value] of Object.entries(teamThemeVars(colors, mode))) root.style.setProperty(name, value);
}

/** Back to the stylesheet defaults: CoachCompass pink. */
export function clearTeamColors(root: HTMLElement = document.documentElement): void {
  for (const name of TEAM_THEME_VARS) root.style.removeProperty(name);
  root.style.removeProperty('--team-name');
}

/** The team colour as used on paper: a thin accent that still shows on a black-and-white printer. */
export function printAccent(colors: TeamColors): string {
  return brandColorOn(colors, '#ffffff');
}
