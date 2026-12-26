import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { cleanObject } from '../../common/formatters.js';
import { buildListingSearch, hasUrlFilters, parseListingSearch } from '../filters/filterUrlParams.js';
import { getDefaultFiltersForType } from './utils/filterDefaults.js';
import { LISTING_DEFAULTS } from '../types/index.js';

/**
 * Listing filters, category, page and My Listings status, read from the URL and changed by navigating.
 * There is no local copy, so Back and refresh always show what the address says.
 */
export const useListingFilters = ({ mode = 'browse' } = {}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.toString();
  const { category, status, filters } = useMemo(() => parseListingSearch(search, mode), [search, mode]);
  const [showFilterSidebar, setShowFilterSidebar] = useState(false);

  const cleanedFilters = useMemo(() => cleanObject(filters), [filters]);
  const hasActiveFilters = useMemo(
    () => (mode === 'mine' ? Boolean(category || status) : hasUrlFilters(category, filters)),
    [category, filters, mode, status],
  );

  const goTo = useCallback(
    (next, options) => {
      const params = buildListingSearch({ category, status, filters, ...next }, mode);
      if (params.toString() !== search) setSearchParams(params, options);
    },
    [category, filters, mode, search, setSearchParams, status],
  );

  /** Merges the given filters and returns to the first page. */
  const updateFilters = useCallback(
    (changes, options) => {
      goTo({ filters: { ...filters, ...changes, page: LISTING_DEFAULTS.PAGE } }, options);
    },
    [filters, goTo],
  );

  const setPage = useCallback((page) => goTo({ filters: { ...filters, page } }), [filters, goTo]);

  /** Category filters differ per category, so a change starts from that category's defaults. */
  const onCategoryChange = useCallback(
    (nextCategory) => {
      const next = nextCategory || null;
      goTo({ category: next, filters: getDefaultFiltersForType(next) });
    },
    [goTo],
  );

  const resetFilters = useCallback(() => {
    if (mode === 'mine') goTo({ category: null, status: null, filters: {} });
    else goTo({ filters: getDefaultFiltersForType(category) });
  }, [category, goTo, mode]);

  const setMineStatus = useCallback(
    (nextStatus) => {
      goTo({ status: nextStatus || null, filters: { page: LISTING_DEFAULTS.PAGE } });
    },
    [goTo],
  );

  const toggleFilterSidebar = useCallback(() => setShowFilterSidebar((v) => !v), []);
  const closeFilterSidebar = useCallback(() => setShowFilterSidebar(false), []);

  return {
    filters,
    cleanedFilters,
    selectedCategory: category,
    mineStatus: status,
    hasActiveFilters,
    setPage,
    updateFilters,
    resetFilters,
    onCategoryChange,
    setMineStatus,
    showFilterSidebar,
    toggleFilterSidebar,
    closeFilterSidebar,
  };
};
