import { useQuery } from '@tanstack/react-query';
import { priceHistoryService } from '../services/listingAddonService.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { MINUTE_MS } from '../../common/constants/time.js';

const NO_HISTORY = [];

const usePriceHistory = (listingId, { enabled = true } = {}) => {
  const query = useQuery({
    queryKey: QUERY_KEYS.listings.priceHistory(listingId),
    queryFn: () => priceHistoryService.getPriceHistory(listingId),
    enabled: enabled && !!listingId,
    staleTime: MINUTE_MS,
    gcTime: 30 * MINUTE_MS,
  });

  return {
    priceHistory: query.data || NO_HISTORY,
    loading: query.isLoading,
    error: query.error ?? null,
  };
};

export default usePriceHistory;
