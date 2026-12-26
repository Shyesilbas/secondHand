import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { useDebouncedValue } from '../../common/hooks/useDebouncedValue.js';
import { listingService } from '../services/listingService.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';

const SEARCH_DEBOUNCE_MS = 400;
// A listing number is 8 random characters (backend ListingNoGenerator), so words like IPHONE14 look the same.
const LISTING_NO_PATTERN = /^[A-Z0-9]{8}$/;

/**
 * Search box of the listing pages. The typed term goes to the URL (`q`) once typing pauses and filters titles on
 * the server. A term shaped like a listing number is also looked up by number: a hit replaces the list, a miss
 * leaves the title results in place.
 */
export const useListingSearch = ({ mode, activeTerm, updateFilters }) => {
  const { t } = useTranslation();
  const [searchTerm, setSearchTerm] = useState(activeTerm);
  const syncedTermRef = useRef(activeTerm);

  // URL -> input: Back/Forward and the header search. Terms this hook wrote itself are skipped, so typing on is kept.
  useEffect(() => {
    if (syncedTermRef.current === activeTerm) return;
    syncedTermRef.current = activeTerm;
    setSearchTerm(activeTerm);
  }, [activeTerm]);

  // Input -> URL. Replaces the entry: one Back press leaves the search instead of undoing it letter by letter.
  const debouncedTerm = useDebouncedValue(searchTerm.trim(), SEARCH_DEBOUNCE_MS);
  const lastDebouncedRef = useRef(debouncedTerm);
  useEffect(() => {
    if (lastDebouncedRef.current === debouncedTerm) return;
    lastDebouncedRef.current = debouncedTerm;
    if (debouncedTerm === activeTerm) return;
    syncedTermRef.current = debouncedTerm;
    updateFilters({ title: debouncedTerm || null }, { replace: true });
  }, [activeTerm, debouncedTerm, updateFilters]);

  const clearSearch = useCallback(() => {
    setSearchTerm('');
    updateFilters({ title: null }, { replace: true });
  }, [updateFilters]);

  const maybeListingNo = mode !== 'mine' && LISTING_NO_PATTERN.test(activeTerm);
  const {
    data: listingByNo,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: QUERY_KEYS.listings.byNo(activeTerm),
    queryFn: () => listingService.getListingByNo(activeTerm),
    enabled: maybeListingNo,
    retry: false,
  });
  const lookupFailed = maybeListingNo && error && error.response?.status !== 404;

  return {
    searchTerm,
    setSearchTerm,
    clearSearch,
    listingByNo: maybeListingNo ? listingByNo || null : null,
    refetchByNo: refetch,
    lookingUp: isLoading,
    lookupError: lookupFailed ? t('search_failed', 'Arama tamamlanamadı. Lütfen tekrar deneyin.') : null,
  };
};
