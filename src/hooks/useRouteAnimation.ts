import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlayerRoute } from '@/types/playbook';
import { animationDurationMs, DEFAULT_ANIMATION_SPEED } from '@/lib/routeAnimation';

/**
 * Drives a global 0..1 route timeline (see lib/routeAnimation) for boards that do not
 * need the per-player speed bookkeeping of the play whiteboards. Resumes from the
 * current position after a pause and restarts when it has finished.
 */
export function useRouteAnimation(routes: ReadonlyArray<PlayerRoute>, initialLoop = false) {
  const [progress, setProgressState] = useState(1);
  const [isAnimating, setIsAnimating] = useState(false);
  const [speed, setSpeed] = useState<number>(DEFAULT_ANIMATION_SPEED);
  const [loop, setLoop] = useState(initialLoop);
  const progressRef = useRef(1);
  const raf = useRef<number>();
  const loopTimer = useRef<ReturnType<typeof setTimeout>>();

  const setProgress = useCallback((p: number) => {
    const v = Math.min(1, Math.max(0, p));
    progressRef.current = v;
    setProgressState(v);
  }, []);

  useEffect(() => {
    if (!isAnimating) return undefined;
    const duration = animationDurationMs(routes, speed);
    const startedAt = Date.now() - progressRef.current * duration;
    const tick = () => {
      const p = Math.min(1, (Date.now() - startedAt) / duration);
      setProgress(p);
      if (p < 1) {
        raf.current = requestAnimationFrame(tick);
      } else if (loop) {
        loopTimer.current = setTimeout(() => {
          setProgress(0);
          setIsAnimating(true);
        }, 500);
        setIsAnimating(false);
      } else {
        setIsAnimating(false);
      }
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [isAnimating, routes, speed, loop, setProgress]);

  useEffect(() => () => {
    if (loopTimer.current) clearTimeout(loopTimer.current);
  }, []);

  const stopLoopTimer = () => {
    if (loopTimer.current) clearTimeout(loopTimer.current);
  };

  const play = useCallback(() => {
    stopLoopTimer();
    if (progressRef.current >= 1) setProgress(0);
    setIsAnimating(true);
  }, [setProgress]);

  const pause = useCallback(() => {
    stopLoopTimer();
    setIsAnimating(false);
  }, []);

  const reset = useCallback(() => {
    stopLoopTimer();
    setIsAnimating(false);
    setProgress(0);
  }, [setProgress]);

  /** Back to the resting picture (full routes shown, nothing running). */
  const idle = useCallback(() => {
    stopLoopTimer();
    setIsAnimating(false);
    setProgress(1);
  }, [setProgress]);

  return { progress, isAnimating, speed, setSpeed, loop, setLoop, play, pause, reset, idle, setProgress };
}
