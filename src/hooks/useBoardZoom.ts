import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

/**
 * Zoom and pan for any whiteboard surface, implemented once.
 *
 * The board is wrapped in a viewport element (overflow hidden). The content
 * inside it is moved with one CSS transform: translate(x, y) scale(scale) from the
 * viewport center. Because the transform sits on a wrapper (not on the SVG
 * viewBox), SVG.getScreenCTM() already includes it, so FootballField's
 * screen-to-field mapping, and with it the nearest-player tap logic, stays
 * exact at every zoom level.
 *
 * Touch: two fingers pinch (zoom about the midpoint) and drag (pan) at once.
 * One finger is never taken, so players and drawings keep working.
 * Mouse / trackpad: ctrl+wheel (a trackpad pinch) zooms about the pointer.
 * Buttons: zoomIn / zoomOut / reset, plus drag-to-pan through the pan overlay
 * in ZoomableField.
 */

export interface BoardTransform {
  scale: number;
  x: number;
  y: number;
}

export interface BoardSize {
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

export const IDENTITY_TRANSFORM: BoardTransform = { scale: 1, x: 0, y: 0 };
export const DEFAULT_MIN_SCALE = 1;
export const DEFAULT_MAX_SCALE = 4;
export const ZOOM_STEP = 1.5;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Keeps the content covering the viewport: no empty gutters when zoomed in, centered at scale 1. */
export function clampTransform(
  t: BoardTransform,
  size: BoardSize,
  minScale: number = DEFAULT_MIN_SCALE,
  maxScale: number = DEFAULT_MAX_SCALE,
): BoardTransform {
  const scale = clamp(t.scale, minScale, maxScale);
  if (Math.abs(scale - 1) < 0.001) return { ...IDENTITY_TRANSFORM };
  const limitX = Math.max(0, ((scale - 1) * size.w) / 2);
  const limitY = Math.max(0, ((scale - 1) * size.h) / 2);
  return { scale, x: clamp(t.x, -limitX, limitX), y: clamp(t.y, -limitY, limitY) };
}

/**
 * Zoom to nextScale keeping the content point under `focal` fixed.
 * `focal` is in pixels relative to the viewport center.
 */
export function zoomAt(
  t: BoardTransform,
  nextScale: number,
  focal: Point,
  size: BoardSize,
  minScale: number = DEFAULT_MIN_SCALE,
  maxScale: number = DEFAULT_MAX_SCALE,
): BoardTransform {
  const target = clamp(nextScale, minScale, maxScale);
  const k = 1 - target / t.scale;
  return clampTransform(
    { scale: target, x: t.x + k * (focal.x - t.x), y: t.y + k * (focal.y - t.y) },
    size,
    minScale,
    maxScale,
  );
}

/**
 * Transform for a two-finger gesture. `start` is the transform when the second
 * finger landed, mid0/dist0 the fingers' midpoint and spread at that moment,
 * mid1/dist1 now. The content point that was under the first midpoint ends up
 * under the current one, so pinch and two-finger drag compose naturally.
 */
export function pinchTransform(
  start: BoardTransform,
  mid0: Point,
  dist0: number,
  mid1: Point,
  dist1: number,
  size: BoardSize,
  minScale: number = DEFAULT_MIN_SCALE,
  maxScale: number = DEFAULT_MAX_SCALE,
): BoardTransform {
  const ratio = dist0 > 0 ? dist1 / dist0 : 1;
  const scale = clamp(start.scale * ratio, minScale, maxScale);
  const factor = scale / start.scale;
  return clampTransform(
    {
      scale,
      x: mid1.x - factor * (mid0.x - start.x),
      y: mid1.y - factor * (mid0.y - start.y),
    },
    size,
    minScale,
    maxScale,
  );
}

export function transformStyle(t: BoardTransform): CSSProperties {
  return {
    transform: `translate(${t.x}px, ${t.y}px) scale(${t.scale})`,
    transformOrigin: 'center center',
  };
}

interface UseBoardZoomOptions {
  minScale?: number;
  maxScale?: number;
  step?: number;
}

export function useBoardZoom({
  minScale = DEFAULT_MIN_SCALE,
  maxScale = DEFAULT_MAX_SCALE,
  step = ZOOM_STEP,
}: UseBoardZoomOptions = {}) {
  const [transform, setTransformState] = useState<BoardTransform>(IDENTITY_TRANSFORM);
  const [gesturing, setGesturing] = useState(false);
  const transformRef = useRef(transform);
  const elementRef = useRef<HTMLElement | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  const setTransform = useCallback((next: BoardTransform) => {
    transformRef.current = next;
    setTransformState(next);
  }, []);

  const measure = useCallback((): { size: BoardSize; center: Point } => {
    const rect = elementRef.current?.getBoundingClientRect();
    if (!rect) return { size: { w: 0, h: 0 }, center: { x: 0, y: 0 } };
    return {
      size: { w: rect.width, h: rect.height },
      center: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
    };
  }, []);

  /** Callback ref for the viewport element; (re)attaches the native gesture listeners. */
  const viewportRef = useCallback((el: HTMLElement | null) => {
    cleanupRef.current?.();
    cleanupRef.current = null;
    elementRef.current = el;
    if (!el) return;

    let pinch: { start: BoardTransform; mid0: Point; dist0: number } | null = null;

    const read = (e: TouchEvent) => {
      const a = e.touches[0];
      const b = e.touches[1];
      const { center } = measure();
      return {
        mid: { x: (a.clientX + b.clientX) / 2 - center.x, y: (a.clientY + b.clientY) / 2 - center.y },
        dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
      };
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length < 2) return;
      const { mid, dist } = read(e);
      pinch = { start: transformRef.current, mid0: mid, dist0: dist };
      setGesturing(true);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!pinch || e.touches.length < 2) return;
      e.preventDefault();
      const { mid, dist } = read(e);
      setTransform(pinchTransform(pinch.start, pinch.mid0, pinch.dist0, mid, dist, measure().size, minScale, maxScale));
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!pinch) return;
      if (e.touches.length >= 2) {
        // A third finger came or went: restart from the current state so nothing jumps.
        const { mid, dist } = read(e);
        pinch = { start: transformRef.current, mid0: mid, dist0: dist };
        return;
      }
      pinch = null;
      setGesturing(false);
    };

    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return; // trackpad pinch arrives as ctrl+wheel
      e.preventDefault();
      const { size, center } = measure();
      const current = transformRef.current;
      const next = current.scale * Math.exp(-e.deltaY * 0.01);
      setTransform(zoomAt(current, next, { x: e.clientX - center.x, y: e.clientY - center.y }, size, minScale, maxScale));
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: false });
    cleanupRef.current = () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      el.removeEventListener('wheel', onWheel);
    };
  }, [maxScale, measure, minScale, setTransform]);

  useEffect(() => () => cleanupRef.current?.(), []);

  const zoomBy = useCallback((factor: number) => {
    const { size } = measure();
    const current = transformRef.current;
    setTransform(zoomAt(current, current.scale * factor, { x: 0, y: 0 }, size, minScale, maxScale));
  }, [maxScale, measure, minScale, setTransform]);

  const zoomIn = useCallback(() => zoomBy(step), [step, zoomBy]);
  const zoomOut = useCallback(() => zoomBy(1 / step), [step, zoomBy]);
  const reset = useCallback(() => setTransform({ ...IDENTITY_TRANSFORM }), [setTransform]);

  /** Move the content by a pixel delta (drag-to-pan from the pan overlay). */
  const panBy = useCallback((dx: number, dy: number) => {
    const { size } = measure();
    const current = transformRef.current;
    setTransform(clampTransform({ ...current, x: current.x + dx, y: current.y + dy }, size, minScale, maxScale));
  }, [maxScale, measure, minScale, setTransform]);

  return {
    viewportRef,
    transform,
    style: transformStyle(transform),
    scale: transform.scale,
    isZoomed: transform.scale > 1.001,
    canZoomIn: transform.scale < maxScale - 0.001,
    canZoomOut: transform.scale > minScale + 0.001,
    gesturing,
    zoomIn,
    zoomOut,
    reset,
    panBy,
  };
}
