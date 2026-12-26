import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useClickOutside } from '../../../hooks/useClickOutside.js';
import { useEscapeKey } from '../../../hooks/useEscapeKey.js';

const OPEN_DELAY_MS = 120;
const CLOSE_DELAY_MS = 200;

/**
 * One open header menu at a time. A mouse opens it by resting on the icon and closes it by leaving;
 * a click (touch, keyboard, mouse) pins it until the next click, Escape or a click outside.
 */
export const useHeaderMenus = () => {
  const [open, setOpen] = useState(null);
  const containerRef = useRef(null);
  const pinnedRef = useRef(false);
  const timerRef = useRef(null);

  const schedule = useCallback((action, delay) => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(action, delay);
  }, []);

  const closeAll = useCallback(() => {
    clearTimeout(timerRef.current);
    pinnedRef.current = false;
    setOpen(null);
  }, []);

  const toggle = useCallback(
    (name) => {
      clearTimeout(timerRef.current);
      const closing = open === name && pinnedRef.current;
      pinnedRef.current = !closing;
      setOpen(closing ? null : name);
    },
    [open],
  );

  /** Props for the element that wraps an icon and its panel. */
  const hoverProps = useCallback(
    (name) => ({
      onPointerEnter: (event) => {
        if (event.pointerType !== 'mouse' || pinnedRef.current) return;
        schedule(() => setOpen(name), OPEN_DELAY_MS);
      },
      onPointerLeave: (event) => {
        if (event.pointerType !== 'mouse' || pinnedRef.current) return;
        schedule(() => setOpen(null), CLOSE_DELAY_MS);
      },
    }),
    [schedule],
  );

  useEffect(() => () => clearTimeout(timerRef.current), []);
  useClickOutside(containerRef, closeAll, open != null);
  useEscapeKey(closeAll, open != null);

  return useMemo(() => ({ open, containerRef, closeAll, toggle, hoverProps }), [open, closeAll, toggle, hoverProps]);
};
