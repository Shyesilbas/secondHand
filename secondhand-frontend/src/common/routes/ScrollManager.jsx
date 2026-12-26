import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { STORAGE_KEYS } from '../constants/storageKeys.js';

// How long Back waits for a page to grow tall enough again (lazy route, list request) before giving up.
const RESTORE_TIMEOUT_MS = 2000;
const USER_SCROLL_EVENTS = ['wheel', 'touchstart', 'keydown', 'mousedown'];

const readPositions = () => {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEYS.SCROLL_POSITIONS)) || {};
  } catch {
    return {};
  }
};

const writePositions = (positions) => {
  try {
    sessionStorage.setItem(STORAGE_KEYS.SCROLL_POSITIONS, JSON.stringify(positions));
  } catch {
    // Without storage only a refresh loses its position.
  }
};

/** Scrolls to `top` as soon as the page is tall enough; the user's own scrolling cancels it. */
const restoreScroll = (top) => {
  const deadline = performance.now() + RESTORE_TIMEOUT_MS;
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    USER_SCROLL_EVENTS.forEach((event) => window.removeEventListener(event, stop));
  };
  const attempt = () => {
    window.scrollTo({ top, behavior: 'instant' });
    if (Math.abs(window.scrollY - top) <= 1 || performance.now() > deadline) stop();
    else frame = requestAnimationFrame(attempt);
  };
  USER_SCROLL_EVENTS.forEach((event) => window.addEventListener(event, stop, { passive: true }));
  attempt();
  return stop;
};

/**
 * Window scroll across routes. A new path opens at the top; Back, Forward and a refresh return to where that
 * history entry was left; a change of search parameters alone (filters, tabs, pages) is left to the page.
 */
const ScrollManager = () => {
  const { key, pathname } = useLocation();
  // The first entry of every tab session is keyed `default`, so the path tells those pages apart.
  const entry = `${key}:${pathname}`;
  const navigationType = useNavigationType();
  const positionsRef = useRef(null);
  const entryRef = useRef(entry);
  const pathnameRef = useRef(null);

  if (positionsRef.current === null) positionsRef.current = readPositions();

  useEffect(() => {
    // The browser's own attempt runs before the new page has rendered, so it would land in the wrong place.
    window.history.scrollRestoration = 'manual';
    const onScroll = () => {
      positionsRef.current[entryRef.current] = Math.round(window.scrollY);
    };
    const onPageHide = () => writePositions(positionsRef.current);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.history.scrollRestoration = 'auto';
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, []);

  useLayoutEffect(() => {
    const samePath = pathnameRef.current === pathname;
    pathnameRef.current = pathname;
    entryRef.current = entry;
    if (navigationType === 'POP') return restoreScroll(positionsRef.current[entry] ?? 0);
    if (!samePath) window.scrollTo({ top: 0, behavior: 'instant' });
    return undefined;
  }, [entry, navigationType, pathname]);

  return null;
};

export default ScrollManager;
