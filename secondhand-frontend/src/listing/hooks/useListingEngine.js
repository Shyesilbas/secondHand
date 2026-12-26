import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { listingService } from '../services/listingService.js';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { useListingFilters } from './useListingFilters.js';
import { useListingPagination } from './useListingPagination.js';
import { useListingSearch } from './useListingSearch.js';
import { LISTING_DEFAULTS, NON_PURCHASABLE_TYPES } from '../types/index.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { MINUTE_MS } from '../../common/constants/time.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';

/**
 * Orchestrates listing filters, pagination, and search sub-hooks
 */
export const useListingEngine = ({ mode = 'browse' } = {}) => {
  const { t } = useTranslation();
  const { user, isAuthenticated } = useAuthState();
  const filterHook = useListingFilters({ mode });
  const { cleanedFilters, mineStatus } = filterHook;

  // React Query data fetching
  const queryKey = useMemo(() => {
    if (mode === 'mine') {
      return QUERY_KEYS.listings.mine(user?.id, {
        page: cleanedFilters.page,
        size: cleanedFilters.size,
        listingType: cleanedFilters.listingType || null,
        title: cleanedFilters.title || null,
        status: mineStatus || null,
      });
    }
    return QUERY_KEYS.listings.filtered({ ...cleanedFilters, userId: user?.id || null });
  }, [cleanedFilters, mineStatus, mode, user?.id]);

  const canFetch = mode === 'mine' ? Boolean(isAuthenticated && user?.id) : true;

  const {
    data,
    isLoading: listLoading,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey,
    queryFn: () => {
      if (mode === 'mine') {
        return listingService.getMyListings(
          cleanedFilters.page,
          cleanedFilters.size,
          cleanedFilters.listingType || null,
          cleanedFilters.title || null,
          mineStatus || null,
        );
      }
      return listingService.filterListings(cleanedFilters);
    },
    enabled: canFetch,
    staleTime: 2 * MINUTE_MS,
    gcTime: 5 * MINUTE_MS,
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  const searchHook = useListingSearch({
    mode,
    activeTerm: filterHook.filters.title || '',
    updateFilters: filterHook.updateFilters,
  });

  // A listing found by its number stands in for the list: one result, no pages.
  const { listingByNo, refetchByNo } = searchHook;
  const isLoading = listLoading || searchHook.lookingUp;
  const listings = useMemo(() => (listingByNo ? [listingByNo] : data?.content || []), [data?.content, listingByNo]);
  const error =
    queryError && !listingByNo
      ? getErrorMessage(queryError, t('error_state_desc', 'Bağlantını kontrol edip tekrar dene.'))
      : null;

  const paginationHook = useListingPagination({
    data,
    filters: filterHook.filters,
    onPageChange: filterHook.setPage,
  });

  const { setSearchTerm } = searchHook;
  const { resetFilters, onCategoryChange, setMineStatus } = filterHook;

  // These start a new list, so a term still being typed must not come back into it.
  const wrappedResetFilters = useCallback(() => {
    setSearchTerm('');
    resetFilters();
  }, [resetFilters, setSearchTerm]);

  const wrappedOnCategoryChange = useCallback(
    (category) => {
      setSearchTerm('');
      onCategoryChange(category);
    },
    [onCategoryChange, setSearchTerm],
  );

  const wrappedSetMineStatus = useCallback(
    (status) => {
      setSearchTerm('');
      setMineStatus(status);
    },
    [setMineStatus, setSearchTerm],
  );

  const refresh = useCallback(
    () => Promise.all([refetch(), listingByNo ? refetchByNo() : null]),
    [listingByNo, refetch, refetchByNo],
  );

  // Mine-mode specific: low stock alerts
  const lowStockListings = useMemo(() => {
    if (mode !== 'mine') return [];
    return listings.filter((listing) => {
      if (!listing) return false;
      if (NON_PURCHASABLE_TYPES.includes(listing.type)) return false;
      if (listing.quantity == null) return false;
      const qty = Number(listing.quantity);
      if (!Number.isFinite(qty)) return false;
      return qty > 0 && qty < LISTING_DEFAULTS.LOW_STOCK_MAX_QUANTITY;
    });
  }, [listings, mode]);

  const [lowStockOpen, setLowStockOpen] = useState(false);
  const openLowStock = useCallback(() => setLowStockOpen(true), []);
  const closeLowStock = useCallback(() => setLowStockOpen(false), []);
  const toggleLowStock = useCallback(() => setLowStockOpen((v) => !v), []);

  return {
    mode,
    listings,
    totalPages: listingByNo ? 1 : paginationHook.totalPages,
    totalElements: listingByNo ? 1 : paginationHook.totalElements,
    currentPage: listingByNo ? 0 : paginationHook.currentPage,
    handlePageChange: paginationHook.handlePageChange,
    isLoading,
    error,
    filters: filterHook.filters,
    selectedCategory: filterHook.selectedCategory,
    updateFilters: filterHook.updateFilters,
    resetFilters: wrappedResetFilters,
    refresh,
    onCategoryChange: wrappedOnCategoryChange,
    showFilterSidebar: filterHook.showFilterSidebar,
    hasActiveFilters: filterHook.hasActiveFilters,
    toggleFilterSidebar: filterHook.toggleFilterSidebar,
    closeFilterSidebar: filterHook.closeFilterSidebar,
    search: {
      term: searchHook.searchTerm,
      setTerm: searchHook.setSearchTerm,
      lookupError: searchHook.lookupError,
      clear: searchHook.clearSearch,
    },
    mine:
      mode === 'mine'
        ? {
            status: filterHook.mineStatus,
            setStatus: wrappedSetMineStatus,
          }
        : null,
    alerts:
      mode === 'mine'
        ? {
            lowStock: {
              isOpen: lowStockOpen,
              open: openLowStock,
              close: closeLowStock,
              toggle: toggleLowStock,
              listings: lowStockListings,
              count: lowStockListings.length,
            },
          }
        : null,
  };
};
