import type { FieldPosition } from '@/types/playbook';

/**
 * The football board is 70 yards long with 10-yard end zones (y is 0-100 percent of the length) and
 * offense attacks toward y = 0. A 5-yard no-run zone ends 15 yards from the back line: y of about 21.
 */
const NO_RUN_ZONE_BOTTOM_Y = (15 / 70) * 100;

/** 'red_zone' when the quarterback or center is drawn inside the no-run zone; otherwise 'open'. */
export function inferZone(positions: FieldPosition[], side: 'offense' | 'defense'): 'red_zone' | 'open' {
  if (side !== 'offense') return 'open';
  const anchor = positions.filter((p) => /^(QB|C)$/i.test(p.position));
  if (anchor.length === 0) return 'open';
  return anchor.some((p) => p.y <= NO_RUN_ZONE_BOTTOM_Y) ? 'red_zone' : 'open';
}
