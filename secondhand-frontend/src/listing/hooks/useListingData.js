import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { listingService } from '../services/listingService.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { MINUTE_MS } from '../../common/constants/time.js';

export const useListingData = (listingId, autoFetch = true) => {
  const { t } = useTranslation();
  const {
    data: listing,
    isLoading,
    error: queryError,
    isError,
    refetch,
  } = useQuery({
    queryKey: QUERY_KEYS.listings.detail(listingId),
    queryFn: () => listingService.getListingById(listingId),
    enabled: Boolean(autoFetch && listingId),
    // Price (campaigns), stock and status change on the server, so a cached detail goes stale after a minute
    // and is refetched the next time the page mounts.
    staleTime: MINUTE_MS,
    gcTime: 30 * MINUTE_MS,
    retry: (failureCount, err) => err?.response?.status !== 404 && failureCount < 1,
    retryDelay: 1000,
  });

  // A missing listing is a normal answer (404), not a connection problem: the page shows its own wording.
  const notFound = isError && queryError?.response?.status === 404;
  const error =
    isError && !notFound ? getErrorMessage(queryError, t('listing_load_failed', 'İlan yüklenemedi.')) : null;

  return { listing: listing || null, isLoading, error, notFound, refetch };
};
