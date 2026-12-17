/**
 * Which step caption to show at a given point of the drill animation.
 *
 * `progress` is the global 0..1 timeline from useRouteAnimation. The captions split it into equal
 * parts. At 1 the board is at rest (full routes drawn, nothing playing) so no caption is shown.
 * Returns -1 when nothing should be shown.
 */
export function captionIndex(count: number, progress: number): number {
  if (count <= 0 || progress >= 1) return -1;
  const p = Math.max(0, progress);
  return Math.min(count - 1, Math.floor(p * count));
}
