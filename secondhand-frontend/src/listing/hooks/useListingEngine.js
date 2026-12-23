import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { listingService } from '../services/listingService.js';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { useListingFilters } from './useListingFilters.js';
import { useListingPagination } from './useListingPagination.js';
import { useListingSearch } from './useListingSearch.js';
import { LISTING_DEFAULTS, LISTING_TYPES, NON_PURCHASABLE_TYPES } from '../types/index.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { MINUTE_MS } from '../../common/constants/time.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';

/**
 * Orchestrates listing filters, pagination, and search sub-hooks
 */
export const useListingEngine = ({ initialListingType = LISTING_TYPES.VEHICLE, mode: initialMode = 'browse' } = {}) => {
 const { t } = useTranslation();
 const location = useLocation();
 const { user, isAuthenticated } = useAuthState();

 const navState = useMemo(() => {
 if (location?.state) return location.state;
 return window.history.state?.usr || null;
 }, [location?.state]);
 const engineModeFromNav = navState?.mode || null;
 const [mode] = useState(engineModeFromNav || initialMode || 'browse');

 // Initialize filters sub-hook (onFiltersChange will be set after search hook initialization)
 const filterHook = useListingFilters({
 initialListingType,
 mode,
 location,
 navState,
 user,
 onFiltersChange: undefined,
 });

 // React Query data fetching
 const queryKey = useMemo(() => {
 if (mode === 'mine') {
 return QUERY_KEYS.listings.mine(user?.id, {
 page: filterHook.cleanedFilters?.page ?? 0,
 size: filterHook.cleanedFilters?.size ?? LISTING_DEFAULTS.FILTER_PAGE_SIZE,
 listingType: filterHook.cleanedFilters?.listingType || null,
 title: filterHook.cleanedFilters?.title || null,
 status: filterHook.mineStatus || null,
 });
 }
 return QUERY_KEYS.listings.filtered({ ...filterHook.cleanedFilters, userId: user?.id || null });
 }, [filterHook.cleanedFilters, filterHook.mineStatus, mode, user?.id]);

 const canFetch = mode === 'mine'
 ? Boolean(isAuthenticated && user?.id)
 : true;

 const { data, isLoading, error: queryError, refetch } = useQuery({
 queryKey,
 queryFn: () => {
 if (mode === 'mine') {
 return listingService.getMyListings(
 filterHook.cleanedFilters?.page ?? 0,
 filterHook.cleanedFilters?.size ?? LISTING_DEFAULTS.FILTER_PAGE_SIZE,
 filterHook.cleanedFilters?.listingType || null,
 filterHook.cleanedFilters?.title || null,
 filterHook.mineStatus || null
 );
 }
 return listingService.filterListings(filterHook.cleanedFilters);
 },
 enabled: canFetch,
 staleTime: 2 * MINUTE_MS,
 gcTime: 5 * MINUTE_MS,
 retry: 2,
 retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
 });

 const rawListings = useMemo(() => data?.content || [], [data?.content]);
 const listings = rawListings;
 const error = queryError ? getErrorMessage(queryError, t('listings_load_failed', 'İlanlar yüklenemedi.')) : null;

 const paginationHook = useListingPagination({
 data,
 filters: filterHook.filters,
 onPageChange: filterHook.setPage,
 });

 // Initialize search sub-hook
 const urlSearchQuery = useMemo(() => {
 try {
 return new URLSearchParams(location.search).get('q') || '';
 } catch {
 return '';
 }
 }, [location.search]);

 const searchHook = useListingSearch({
 listings,
 mode,
 filters: filterHook.filters,
 selectedCategory: filterHook.selectedCategory,
 urlSearchQuery,
 updateFilters: filterHook.updateFilters,
 });

 // Wire up filter changes to clear search
 const wrappedUpdateFilters = useCallback((newFilters) => {
 filterHook.updateFilters(newFilters);
 searchHook.clearSearch();
 }, [filterHook, searchHook]);

 const wrappedResetFilters = useCallback(() => {
 filterHook.resetFilters();
 searchHook.clearSearch();
 }, [filterHook, searchHook]);

 const wrappedOnCategoryChange = useCallback((category) => {
 filterHook.onCategoryChange(category);
 searchHook.clearSearch();
 }, [filterHook, searchHook]);

 const wrappedSetMineStatus = useCallback((status) => {
 filterHook.setMineStatus(status);
 searchHook.clearSearch();
 }, [filterHook, searchHook]);

 const refresh = useCallback(() => refetch(), [refetch]);

 // Mine-mode specific: low stock alerts
 const lowStockListings = useMemo(() => {
 if (mode !== 'mine') return [];
 const source = searchHook.filteredListings;
 if (!Array.isArray(source)) return [];
 return source.filter((listing) => {
 if (!listing) return false;
 if (NON_PURCHASABLE_TYPES.includes(listing.type)) return false;
 if (listing.quantity == null) return false;
 const qty = Number(listing.quantity);
 if (!Number.isFinite(qty)) return false;
 return qty > 0 && qty < LISTING_DEFAULTS.LOW_STOCK_MAX_QUANTITY;
 });
 }, [mode, searchHook.filteredListings]);

 const [lowStockOpen, setLowStockOpen] = useState(false);
 const openLowStock = useCallback(() => setLowStockOpen(true), []);
 const closeLowStock = useCallback(() => setLowStockOpen(false), []);
 const toggleLowStock = useCallback(() => setLowStockOpen((v) => !v), []);

 // Return unified interface (backward compatible)
 return {
 mode,
 listings,
 filteredListings: searchHook.filteredListings,
 totalPages: paginationHook.totalPages,
 totalElements: paginationHook.totalElements,
 currentPage: paginationHook.currentPage,
 handlePageChange: paginationHook.handlePageChange,
 isLoading,
 error,
 filters: filterHook.filters,
 selectedCategory: filterHook.selectedCategory,
 updateFilters: wrappedUpdateFilters,
 resetFilters: wrappedResetFilters,
 refresh,
 onCategoryChange: wrappedOnCategoryChange,
 showFilterSidebar: filterHook.showFilterSidebar,
 hasActiveFilters: filterHook.hasActiveFilters,
 toggleFilterSidebar: filterHook.toggleFilterSidebar,
 openFilterSidebar: filterHook.openFilterSidebar,
 closeFilterSidebar: filterHook.closeFilterSidebar,
 search: {
 term: searchHook.searchTerm,
 setTerm: searchHook.setSearchTerm,
 mode: searchHook.searchMode,
 listingNo: searchHook.listingNo,
 clear: searchHook.clearSearch,
 },
 mine: mode === 'mine'
 ? {
 status: filterHook.mineStatus,
 setStatus: wrappedSetMineStatus,
 }
 : null,
 alerts: mode === 'mine'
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

