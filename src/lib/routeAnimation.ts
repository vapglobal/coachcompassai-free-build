/**
 * Route animation math shared by every whiteboard that draws a FootballField
 * (Game Day SHOW, Design animate, phone layout PLAY).
 *
 * Model: players run their routes at a constant ground speed. At 1x the base
 * speed is FIELD_UNITS_PER_SECOND (14 units/s, so a ~60 unit seam takes about
 * 4.3 s). The play ends when the slowest-finishing route ends, so long routes
 * take longer than short ones. A per-player multiplier scales that player's
 * ground speed. `progress` is the global timeline position 0..1.
 */
import type { PlayerRoute, RoutePoint } from '@/types/playbook';

/** Field units covered per second at 1x speed with a 1.0 player multiplier. */
export const FIELD_UNITS_PER_SECOND = 14;
/** Never animate shorter than this, even for tiny routes. */
export const MIN_DURATION_MS = 800;
/** SPEED_ANIMATION_MAP gives an "average" kid 0.8; that maps to 1.0 here. */
export const AVERAGE_SPEED_MULTIPLIER = 0.8;
export const SPEED_STEPS = [0.5, 1, 1.5, 2] as const;
export const DEFAULT_ANIMATION_SPEED = 1;

export function routeLength(points: ReadonlyArray<RoutePoint>): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return total;
}

/** Point at `fraction` (0..1) of the way along a polyline, by distance. */
export function pointAlongRoute(points: ReadonlyArray<RoutePoint>, fraction: number): RoutePoint {
  if (points.length === 0) return { x: 0, y: 0 };
  if (points.length === 1 || fraction <= 0) return { x: points[0].x, y: points[0].y };
  const last = points[points.length - 1];
  if (fraction >= 1) return { x: last.x, y: last.y };
  const target = routeLength(points) * fraction;
  let walked = 0;
  for (let i = 1; i < points.length; i++) {
    const seg = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    if (walked + seg >= target) {
      const t = seg > 0 ? (target - walked) / seg : 0;
      return {
        x: points[i - 1].x + t * (points[i].x - points[i - 1].x),
        y: points[i - 1].y + t * (points[i].y - points[i - 1].y),
      };
    }
    walked += seg;
  }
  return { x: last.x, y: last.y };
}

/** Turns the legacy per-player animation multiplier (0.4-1.5, 0.8 = average) into a ground speed factor. */
export function normalizeSpeedMultiplier(multiplier: number): number {
  if (!Number.isFinite(multiplier) || multiplier <= 0) return 1;
  return Math.min(1.5, Math.max(0.5, multiplier / AVERAGE_SPEED_MULTIPLIER));
}

/** Map of route key (position name) to ground speed factor, from per-player animation speeds. */
export function routeSpeedsByPosition(
  positions: ReadonlyArray<{ position: string; playerId?: string }>,
  animationSpeeds: ReadonlyArray<{ playerId: string; animationMultiplier: number }>,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const pos of positions) {
    if (!pos.playerId) continue;
    const s = animationSpeeds.find((a) => a.playerId === pos.playerId);
    if (s) out[pos.position] = normalizeSpeedMultiplier(s.animationMultiplier);
  }
  return out;
}

const usable = (routes: ReadonlyArray<PlayerRoute>) =>
  routes.filter((r) => r.route.length >= 2 && routeLength(r.route) > 0);

/** Seconds (at 1x) one route takes at its player's ground speed. */
export function routeTimeSeconds(route: PlayerRoute, speedFactor = 1): number {
  return routeLength(route.route) / (FIELD_UNITS_PER_SECOND * (speedFactor > 0 ? speedFactor : 1));
}

/** Seconds (at 1x) until the slowest-finishing route is done. */
export function maxRouteTimeSeconds(
  routes: ReadonlyArray<PlayerRoute>,
  routeSpeeds: Record<string, number> = {},
): number {
  return usable(routes).reduce((m, r) => Math.max(m, routeTimeSeconds(r, routeSpeeds[r.player] ?? 1)), 0);
}

/** Whole-play duration in ms for a speed setting (0.5x, 1x, 1.5x, 2x ...). */
export function animationDurationMs(
  routes: ReadonlyArray<PlayerRoute>,
  speed = DEFAULT_ANIMATION_SPEED,
  routeSpeeds: Record<string, number> = {},
): number {
  const seconds = maxRouteTimeSeconds(routes, routeSpeeds) / (speed > 0 ? speed : 1);
  return Math.max(MIN_DURATION_MS, Math.round(seconds * 1000));
}

/** How far along its own route a player is (0..1) at global timeline `progress`. */
export function routeFraction(
  progress: number,
  route: PlayerRoute,
  routes: ReadonlyArray<PlayerRoute>,
  routeSpeeds: Record<string, number> = {},
): number {
  if (progress <= 0) return 0;
  const own = routeTimeSeconds(route, routeSpeeds[route.player] ?? 1);
  if (own <= 0) return progress > 0 ? 1 : 0;
  const max = maxRouteTimeSeconds(routes, routeSpeeds);
  return Math.min(1, Math.max(0, (progress * max) / own));
}
