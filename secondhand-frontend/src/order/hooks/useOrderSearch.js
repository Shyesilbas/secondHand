import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDebouncedValue } from '../../common/hooks/useDebouncedValue.js';

const DEBOUNCE_MS = 300;
const MIN_CHARS = 2;

/**
 * Live order search, the same behavior as the header search: results follow the text as the user types
 * (300 ms debounce, from 2 characters), Enter applies at once. The `q` URL param is the source of truth so
 * a search survives reloads and links; the backend matches it against the order number, item titles and
 * the other party's name (partial, Turkish letters folded).
 */
export const useOrderSearch = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = (searchParams.get('q') || '').trim();
  const [searchTerm, setSearchTerm] = useState(q);
  const debounced = useDebouncedValue(searchTerm.trim(), DEBOUNCE_MS);
  const lastSent = useRef(q);

  const setQuery = useCallback(
    (value) => {
      lastSent.current = value;
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) next.set('q', value);
          else next.delete('q');
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  // Keep the box in step when the URL changes from outside (back button, a link).
  useEffect(() => {
    if (q !== lastSent.current) {
      lastSent.current = q;
      setSearchTerm(q);
    }
  }, [q]);

  useEffect(() => {
    const next = debounced.length >= MIN_CHARS ? debounced : '';
    if (next !== lastSent.current) setQuery(next);
  }, [debounced, setQuery]);

  const handleSearch = useCallback(
    (e) => {
      e.preventDefault();
      const next = searchTerm.trim();
      if (next !== lastSent.current) setQuery(next);
    },
    [searchTerm, setQuery],
  );

  const clearSearch = useCallback(() => {
    setSearchTerm('');
    setQuery('');
  }, [setQuery]);

  return {
    orderNumber: q,
    searchTerm,
    setSearchTerm,
    isSearchMode: Boolean(q),
    handleSearch,
    clearSearch,
  };
};
