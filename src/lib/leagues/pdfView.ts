/** Zoom steps for the in-app PDF viewer: 25 percent to 400 percent. */
export const ZOOM_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];

export function zoomIn(current: number): number {
  return ZOOM_STEPS.find((z) => z > current + 1e-6) ?? ZOOM_STEPS[ZOOM_STEPS.length - 1];
}

export function zoomOut(current: number): number {
  return [...ZOOM_STEPS].reverse().find((z) => z < current - 1e-6) ?? ZOOM_STEPS[0];
}

/** Scale that makes a page of `pageWidth` points fill `containerWidth` pixels (minus padding). */
export function fitWidthScale(containerWidth: number, pageWidth: number, padding = 16): number {
  if (pageWidth <= 0) return 1;
  const s = (containerWidth - padding) / pageWidth;
  return Math.min(4, Math.max(0.25, s));
}

export function clampPage(page: number, count: number): number {
  if (!Number.isFinite(page)) return 1;
  return Math.max(1, Math.min(Math.max(1, count), Math.floor(page)));
}

/** 1-based pages whose text contains every word of the query (case-insensitive). */
export function pagesWithText(pageTexts: string[], query: string): number[] {
  const ws = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (ws.length === 0) return [];
  const out: number[] = [];
  pageTexts.forEach((t, i) => {
    const hay = t.toLowerCase();
    if (ws.every((w) => hay.includes(w))) out.push(i + 1);
  });
  return out;
}

/** Next match after `current` (wrapping), or null when there is none. */
export function nextMatch(matches: number[], current: number, dir: 1 | -1 = 1): number | null {
  if (matches.length === 0) return null;
  if (dir === 1) return matches.find((p) => p > current) ?? matches[0];
  return [...matches].reverse().find((p) => p < current) ?? matches[matches.length - 1];
}
