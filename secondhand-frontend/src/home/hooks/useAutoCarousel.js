import { useCallback, useEffect, useRef, useState } from 'react';
import { SECOND_MS } from '../../common/constants/time.js';

const ADVANCE_EVERY_MS = 5 * SECOND_MS;
// Fractional widths leave the scroll position a pixel or two short of the end.
const EDGE_PX = 4;

const mediaMatches = (query) => window.matchMedia?.(query)?.matches ?? false;

/** Scroll position one card further in `direction`; past either end it wraps to the other one. */
export const nextScrollLeft = ({ scrollLeft, clientWidth, scrollWidth, step, direction }) => {
  const max = scrollWidth - clientWidth;
  if (direction > 0) return scrollLeft >= max - EDGE_PX ? 0 : Math.min(scrollLeft + step, max);
  return scrollLeft <= EDGE_PX ? max : Math.max(scrollLeft - step, 0);
};

/**
 * Moves a horizontal card strip by itself, one card at a time. It waits while the pointer or the keyboard focus is on
 * the strip, right after a swipe or an arrow press, and in a hidden tab. With reduced motion it never starts.
 */
export const useAutoCarousel = (itemCount) => {
  const rootRef = useRef(null);
  const trackRef = useRef(null);
  const lastTouchedAt = useRef(0);
  const [canScroll, setCanScroll] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [reducedMotion] = useState(() => mediaMatches('(prefers-reduced-motion: reduce)'));

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    const observer = new ResizeObserver(() => setCanScroll(track.scrollWidth > track.clientWidth + EDGE_PX));
    observer.observe(track);
    return () => observer.disconnect();
  }, [itemCount]);

  const move = useCallback(
    (direction) => {
      const track = trackRef.current;
      if (!track || track.children.length < 2) return;
      const { scrollLeft, clientWidth, scrollWidth, children } = track;
      const step = children[1].offsetLeft - children[0].offsetLeft;
      track.scrollTo({
        left: nextScrollLeft({ scrollLeft, clientWidth, scrollWidth, step, direction }),
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    },
    [reducedMotion],
  );

  const autoPlays = canScroll && !reducedMotion;

  useEffect(() => {
    if (!autoPlays || isPaused) return undefined;
    const isInUse = () => {
      const root = rootRef.current;
      // Touch screens keep :hover on the last tapped element, so it only counts with a real pointer.
      const isHovered = mediaMatches('(hover: hover)') && root?.matches(':hover');
      return (
        isHovered || root?.querySelector(':focus-visible') || Date.now() - lastTouchedAt.current < ADVANCE_EVERY_MS
      );
    };
    const timer = setInterval(() => {
      if (!document.hidden && !isInUse()) move(1);
    }, ADVANCE_EVERY_MS);
    return () => clearInterval(timer);
  }, [autoPlays, isPaused, move]);

  const markTouched = useCallback(() => {
    lastTouchedAt.current = Date.now();
  }, []);

  return {
    rootRef,
    trackRef,
    canScroll,
    autoPlays,
    isPaused,
    togglePaused: () => setIsPaused((paused) => !paused),
    showPrevious: () => move(-1),
    showNext: () => move(1),
    markTouched,
  };
};
