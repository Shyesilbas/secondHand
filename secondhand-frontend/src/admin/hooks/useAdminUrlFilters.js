import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Filters kept in the URL so every cross-link (for example "this seller's listings") is a plain link
 * and the back button restores the view. Changing any filter except `page` resets to the first page.
 */
export const useAdminUrlFilters = (defaults) => {
  const [params, setParams] = useSearchParams();

  const filters = useMemo(() => {
    const out = {};
    Object.entries(defaults).forEach(([key, fallback]) => {
      const raw = params.get(key);
      if (raw === null) out[key] = fallback;
      else if (typeof fallback === 'number') out[key] = Number(raw) || 0;
      else if (typeof fallback === 'boolean') out[key] = raw === 'true';
      else out[key] = raw;
    });
    return out;
    // defaults is a literal per page; its content never changes between renders
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const setFilter = useCallback(
    (keyOrChanges, value) => {
      // One call per change set: React Router does not queue consecutive functional updates.
      const changes = typeof keyOrChanges === 'string' ? { [keyOrChanges]: value } : keyOrChanges;
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(changes).forEach(([key, v]) => {
            // A value equal to the page default leaves the URL; anything else, even an empty "all" choice, stays.
            const normalized = v === null || v === undefined ? '' : v;
            if (normalized === (defaults[key] ?? '')) next.delete(key);
            else next.set(key, String(normalized));
          });
          if (!('page' in changes)) next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setParams],
  );

  return [filters, setFilter];
};
