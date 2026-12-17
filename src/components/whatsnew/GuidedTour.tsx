import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { TourStep } from '@/data/featureUpdates';
import { screenIsBusy } from '@/lib/whatsNew';

export type TourEnd = 'done' | 'closed' | 'no-targets' | 'interrupted';

export interface GuidedTourProps {
  steps: TourStep[];
  /** Read by screen readers as the name of the tour. */
  title: string;
  onEnd: (reason: TourEnd) => void;
  /** How long to wait for the first element to appear after the screen opens. */
  waitMs?: number;
  /** Decides whether an element counts as on screen. Tests replace it (the test DOM has no layout). */
  visible?: (el: HTMLElement) => boolean;
}

const POLL_MS = 200;
const BUSY_WAIT_MS = 60_000;
const GAP = 12;
const TIP_WIDTH = 320;

const onScreen = (el: HTMLElement): boolean => {
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return false;
  const style = window.getComputedStyle(el);
  return style.visibility !== 'hidden' && style.display !== 'none';
};

/** The element a step points at: the first one with that data-testid that is really on screen, or null. */
export function findTourTarget(target: string, visible: (el: HTMLElement) => boolean = onScreen): HTMLElement | null {
  const safe = target.replace(/["\\]/g, '');
  const all = Array.from(document.querySelectorAll<HTMLElement>(`[data-testid="${safe}"]`));
  return all.find((el) => visible(el)) ?? null;
}

/** Index of the nearest step at or after `from` (going `dir`) whose element is on screen, or -1. */
export function nextAvailableStep(steps: TourStep[], from: number, dir: 1 | -1, visible?: (el: HTMLElement) => boolean): number {
  for (let i = from; i >= 0 && i < steps.length; i += dir) {
    if (findTourTarget(steps[i].target, visible)) return i;
  }
  return -1;
}

interface Box { top: number; left: number; width: number; height: number }

/**
 * A small guided tour: a spotlight on one element at a time with a one-line tip and Back / Next / Done.
 * A step whose element is not on screen is skipped; if none are, the tour ends quietly. Esc or a tap outside
 * closes it, and focus goes back to where it was.
 */
export function GuidedTour({ steps, title, onEnd, waitMs = 4000, visible }: GuidedTourProps) {
  const [index, setIndex] = useState(-1);
  const [box, setBox] = useState<Box | null>(null);
  const [tipHeight, setTipHeight] = useState(150);
  const returnFocus = useRef<Element | null>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const ended = useRef(false);
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;

  const end = useCallback((reason: TourEnd) => {
    if (ended.current) return;
    ended.current = true;
    const back = returnFocus.current;
    if (back instanceof HTMLElement && back.isConnected) back.focus({ preventScroll: true });
    onEndRef.current(reason);
  }, []);

  // Start: wait for the screen to settle (a dialog closing, the page loading), then find the first step.
  useEffect(() => {
    returnFocus.current = document.activeElement;
    const started = Date.now();
    let clearSince = 0;
    const timer = window.setInterval(() => {
      const now = Date.now();
      if (screenIsBusy()) {
        clearSince = 0;
        if (now - started > BUSY_WAIT_MS) { window.clearInterval(timer); end('interrupted'); }
        return;
      }
      if (!clearSince) clearSince = now;
      const first = nextAvailableStep(steps, 0, 1, visible);
      if (first >= 0) { window.clearInterval(timer); setIndex(first); return; }
      if (now - clearSince > waitMs) { window.clearInterval(timer); end('no-targets'); }
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [steps, waitMs, visible, end]);

  const measure = useCallback(() => {
    if (index < 0) return;
    const el = findTourTarget(steps[index].target, visible);
    if (!el) return;
    const r = el.getBoundingClientRect();
    setBox({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [index, steps, visible]);

  // Each step: bring the element into view, measure it, move focus to the tip.
  useLayoutEffect(() => {
    if (index < 0) return;
    const el = findTourTarget(steps[index].target, visible);
    if (!el) return;
    el.scrollIntoView?.({ block: 'center', inline: 'center' });
    measure();
    const raf = window.requestAnimationFrame(() => { measure(); primaryRef.current?.focus({ preventScroll: true }); });
    return () => window.cancelAnimationFrame(raf);
  }, [index, steps, visible, measure]);

  useLayoutEffect(() => {
    if (tipRef.current) setTipHeight(tipRef.current.offsetHeight || 150);
  }, [index, box]);

  // While open: follow scrolling and resizing, close on Esc, and step aside if a dialog opens or the element goes away.
  useEffect(() => {
    if (index < 0) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); end('closed'); } };
    const watch = window.setInterval(() => {
      if (screenIsBusy()) { end('interrupted'); return; }
      if (!findTourTarget(steps[index].target, visible)) {
        const next = nextAvailableStep(steps, index + 1, 1, visible);
        if (next >= 0) setIndex(next); else end('done');
        return;
      }
      measure();
    }, 500);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      window.clearInterval(watch);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [index, steps, visible, measure, end]);

  if (index < 0 || !box) return null;

  const prev = nextAvailableStep(steps, index - 1, -1, visible);
  const next = nextAvailableStep(steps, index + 1, 1, visible);
  const shown = steps.filter((s) => findTourTarget(s.target, visible));
  const position = Math.max(1, shown.indexOf(steps[index]) + 1);

  const vw = window.innerWidth || 1024;
  const vh = window.innerHeight || 768;
  const width = Math.min(TIP_WIDTH, vw - 2 * GAP);
  const below = box.top + box.height + GAP;
  const top = below + tipHeight <= vh - GAP ? below : Math.max(GAP, box.top - GAP - tipHeight);
  const left = Math.min(Math.max(GAP, box.left + box.width / 2 - width / 2), Math.max(GAP, vw - GAP - width));
  const pad = 6;

  return createPortal(
    <div data-feature-tour data-testid="guided-tour" className="fixed inset-0 z-[70]">
      {/* A tap anywhere outside the tip closes the tour. */}
      <button type="button" aria-label="Close the tour" tabIndex={-1} className="absolute inset-0 h-full w-full cursor-default bg-transparent" onClick={() => end('closed')} data-testid="tour-backdrop" />
      <div
        aria-hidden
        data-testid="tour-spotlight"
        className="pointer-events-none absolute rounded-lg ring-2 ring-primary transition-all duration-150"
        style={{
          top: box.top - pad, left: box.left - pad, width: box.width + 2 * pad, height: box.height + 2 * pad,
          boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.6)',
        }}
      />
      <div
        ref={tipRef}
        role="dialog"
        aria-modal="false"
        aria-label={`${title}: guided tour`}
        data-feature-tour
        data-testid="tour-tip"
        className="absolute rounded-lg border border-primary/40 bg-card p-3 text-card-foreground shadow-xl"
        style={{ top, left, width }}
      >
        <div className="flex items-start gap-2">
          <p className="flex-1 text-base leading-snug" aria-live="polite" data-testid="tour-tip-text">{steps[index].tip}</p>
          <Button type="button" variant="ghost" size="icon" className="-mr-1 -mt-1 h-11 w-11 shrink-0" aria-label="Close the tour" onClick={() => end('closed')} data-testid="tour-close">
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>
        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground" data-testid="tour-count">{position} of {shown.length}</p>
          <div className="flex items-center gap-2">
            {prev >= 0 && (
              <Button type="button" variant="outline" className="min-h-11" onClick={() => setIndex(prev)} data-testid="tour-back">
                <ArrowLeft className="mr-1 h-4 w-4" aria-hidden />Back
              </Button>
            )}
            {next >= 0 ? (
              <Button ref={primaryRef} type="button" className="min-h-11" onClick={() => setIndex(next)} data-testid="tour-next">
                Next<ArrowRight className="ml-1 h-4 w-4" aria-hidden />
              </Button>
            ) : (
              <Button ref={primaryRef} type="button" className="min-h-11" onClick={() => end('done')} data-testid="tour-done">
                Done<Check className="ml-1 h-4 w-4" aria-hidden />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default GuidedTour;
