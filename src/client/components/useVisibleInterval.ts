import { useEffect, useRef, useState } from 'react';

/**
 * A repeating tick that only runs while the tab is visible. Hidden tabs
 * get no rendering anyway, so a 1s clock there only burns wakes (and in
 * browsers that throttle hidden timers hard, a stale display on return);
 * on becoming visible again the tick fires immediately so the display is
 * current before the interval resumes. `active` off means no timer at all.
 */
export function useTickWhenVisible(active: boolean, everyMs: number, onTick: () => void): void {
  const tickRef = useRef(onTick);
  tickRef.current = onTick;
  useEffect(() => {
    if (!active) return;
    let id: number | undefined;
    const start = () => {
      if (id === undefined) id = window.setInterval(() => tickRef.current(), everyMs);
    };
    const stop = () => {
      if (id !== undefined) {
        window.clearInterval(id);
        id = undefined;
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') stop();
      else {
        tickRef.current();
        start();
      }
    };
    if (document.visibilityState !== 'hidden') start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [active, everyMs]);
}

/** A round's visible time, in tenths, shared by Match and Memory. */
export function useVisibleStopwatch(active: boolean) {
  const segmentStartedAt = useRef<number | null>(null);
  const bankedMs = useRef(0);
  const [elapsed, setElapsed] = useState(0);
  const tenths = () => {
    const started = segmentStartedAt.current;
    return Math.floor((bankedMs.current + (started === null ? 0 : Math.max(0, performance.now() - started))) / 100);
  };
  const reset = () => {
    segmentStartedAt.current = document.visibilityState === 'hidden' ? null : performance.now();
    bankedMs.current = 0;
    setElapsed(0);
  };
  useEffect(() => {
    if (!active) return;
    const onVisibility = () => {
      const started = segmentStartedAt.current;
      if (document.visibilityState === 'hidden') {
        if (started !== null) bankedMs.current += Math.max(0, performance.now() - started);
        segmentStartedAt.current = null;
      } else if (started === null) {
        segmentStartedAt.current = performance.now();
      }
    };
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [active]);
  useTickWhenVisible(active, 100, () => setElapsed(tenths()));
  return { elapsed, reset, tenths };
}
