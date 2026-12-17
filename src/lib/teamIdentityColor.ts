/**
 * Colour maths for team identity: parsing, WCAG contrast, HSL, and a perceptual distance.
 * Pure functions, no DOM. Everything takes and returns "#rrggbb" in lower case.
 */

export interface Rgb { r: number; g: number; b: number }
export interface Hsl { h: number; s: number; l: number }

const HEX6 = /^#?([0-9a-f]{6})$/i;
const HEX3 = /^#?([0-9a-f]{3})$/i;

/** "#abc", "abc", "#AABBCC" -> "#aabbcc"; anything else -> null. */
export function normalizeHex(input: string | null | undefined): string | null {
  if (typeof input !== 'string') return null;
  const value = input.trim();
  const six = HEX6.exec(value);
  if (six) return `#${six[1].toLowerCase()}`;
  const three = HEX3.exec(value);
  if (three) return `#${three[1].split('').map((c) => c + c).join('').toLowerCase()}`;
  return null;
}

export const isHex = (input: string | null | undefined): boolean => normalizeHex(input) !== null;

export function hexToRgb(hex: string): Rgb {
  const clean = normalizeHex(hex) ?? '#000000';
  return {
    r: parseInt(clean.slice(1, 3), 16),
    g: parseInt(clean.slice(3, 5), 16),
    b: parseInt(clean.slice(5, 7), 16),
  };
}

const toByte = (n: number): string => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
export const rgbToHex = ({ r, g, b }: Rgb): string => `#${toByte(r)}${toByte(g)}${toByte(b)}`;

export function hexToHsl(hex: string): Hsl {
  const { r, g, b } = hexToRgb(hex);
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
    else if (max === gn) h = ((bn - rn) / d + 2) / 6;
    else h = ((rn - gn) / d + 4) / 6;
  }
  return { h: h * 360, s: s * 100, l: l * 100 };
}

export function hslToHex({ h, s, l }: Hsl): string {
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;
  const k = (n: number) => (n + (((h % 360) + 360) % 360) / 30) % 12;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) => ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex({ r: f(0) * 255, g: f(8) * 255, b: f(4) * 255 });
}

/** The "H S% L%" triplet the app's CSS variables use (see src/index.css). */
export function hslTriplet(hex: string): string {
  const { h, s, l } = hexToHsl(hex);
  return `${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%`;
}

/** WCAG 2 relative luminance, 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG 2 contrast ratio, 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a), lb = luminance(b);
  const hi = Math.max(la, lb), lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

export const AA_TEXT = 4.5;
const NEAR_BLACK = '#0a0a0a';
const WHITE = '#ffffff';

/**
 * Text colour that can be read on `background`: white when white reaches 4.5:1, otherwise near-black
 * (pure black for the few mid-tones where near-black falls just short). Whenever white fails, black
 * reaches at least 4.6:1, so the result always passes and a light yellow never gets white text.
 */
export function readableForeground(background: string): string {
  if (contrastRatio(WHITE, background) >= AA_TEXT) return WHITE;
  return contrastRatio(NEAR_BLACK, background) >= AA_TEXT ? NEAR_BLACK : '#000000';
}

/**
 * Moves a colour's lightness (hue and saturation kept) until it reaches `min` contrast against `surface`.
 * Goes lighter on a dark surface and darker on a light one. A colour that already passes comes back unchanged.
 */
export function clampToContrast(hex: string, surface: string, min: number = AA_TEXT): string {
  const start = normalizeHex(hex) ?? '#000000';
  if (contrastRatio(start, surface) >= min) return start;
  const hsl = hexToHsl(start);
  const lighter = luminance(surface) < 0.5;
  for (let step = 1; step <= 100; step += 1) {
    const l = lighter ? Math.min(100, hsl.l + step) : Math.max(0, hsl.l - step);
    const candidate = hslToHex({ ...hsl, l });
    if (contrastRatio(candidate, surface) >= min) return candidate;
    if (l === 0 || l === 100) break;
  }
  return lighter ? WHITE : '#000000';
}

/** True for black, white and greys (too little colour to carry a team's look). */
export function isAchromatic(hex: string): boolean {
  const { s, l } = hexToHsl(hex);
  return s < 12 || l < 6 || l > 96;
}

// ------------------------------------------------------------------ perceptual distance (CIE Lab, delta E 1976)
function toLab(hex: string): [number, number, number] {
  const { r, g, b } = hexToRgb(hex);
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const rl = lin(r), gl = lin(g), bl = lin(b);
  const x = (rl * 0.4124 + gl * 0.3576 + bl * 0.1805) / 0.95047;
  const y = rl * 0.2126 + gl * 0.7152 + bl * 0.0722;
  const z = (rl * 0.0193 + gl * 0.1192 + bl * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x), fy = f(y), fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** How different two colours look: 0 is identical, about 100 is black against white. */
export function colorDistance(a: string, b: string): number {
  const [l1, a1, b1] = toLab(a);
  const [l2, a2, b2] = toLab(b);
  return Math.sqrt((l1 - l2) ** 2 + (a1 - a2) ** 2 + (b1 - b2) ** 2);
}
