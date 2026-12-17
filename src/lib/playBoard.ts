import type { FieldPosition, Formation, Play, PlayerRoute } from '@/types/playbook';

/**
 * A saved play as it is drawn on a board: the players of its formation and its routes, each route
 * anchored to where its player stands. Pure, shared by the live Game Day board and its tests.
 */
export interface PlayBoard {
  positions: FieldPosition[];
  routes: PlayerRoute[];
}

const FIELD_W = 100;
const FIELD_H = 140;

export function boardForPlay(play: Pick<Play, 'formation_id' | 'routes'> | null | undefined, formations: readonly Formation[]): PlayBoard {
  if (!play) return { positions: [], routes: [] };
  const formation = play.formation_id ? formations.find((f) => f.id === play.formation_id) : undefined;
  const positions = (formation?.positions ?? []).map((p) => ({ ...p }));
  const routes = (play.routes ?? []).map((route) => {
    const at = positions.find((p) => p.position === route.player);
    const first = route.route[0];
    if (!at || !first) return route;
    // The route keeps its shape and starts where its player stands in the formation.
    return { ...route, route: route.route.map((pt, i) => (i === 0 ? { x: at.x, y: at.y } : { x: at.x + (pt.x - first.x), y: at.y + (pt.y - first.y) })) };
  });
  return { positions, routes };
}

/** The same play run to the other side of the field: every player and every route mirrored left to right. */
export function flipBoard(board: PlayBoard): PlayBoard {
  return {
    positions: board.positions.map((p) => ({ ...p, x: FIELD_W - p.x })),
    routes: board.routes.map((r) => ({ ...r, route: r.route.map((pt) => ({ ...pt, x: FIELD_W - pt.x })) })),
  };
}

/**
 * The band of the field the play uses, full width, as an SVG viewBox ("0 y 100 h"). The board shows that
 * band instead of the whole field so the players are large enough to read on a phone at arm's length.
 */
export function boardBand(board: PlayBoard, minHeight = 64, pad = 9): { y: number; height: number; viewBox: string } {
  const ys: number[] = [];
  for (const p of board.positions) ys.push(p.y);
  for (const r of board.routes) for (const pt of r.route) ys.push(pt.y);
  if (ys.length === 0) return { y: 30, height: 80, viewBox: `0 30 ${FIELD_W} 80` };
  let top = Math.min(...ys) - pad;
  let bottom = Math.max(...ys) + pad;
  if (bottom - top < minHeight) {
    const mid = (top + bottom) / 2;
    top = mid - minHeight / 2;
    bottom = mid + minHeight / 2;
  }
  let height = Math.min(FIELD_H, bottom - top);
  top = Math.max(0, Math.min(FIELD_H - height, top));
  top = Math.round(top);
  height = Math.round(height);
  return { y: top, height, viewBox: `0 ${top} ${FIELD_W} ${height}` };
}
