import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { listingService } from '../services/listingService.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { MINUTE_MS } from '../../common/constants/time.js';

export const useListingStatistics = (options = {}) => {
  const {
    data: statistics,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: QUERY_KEYS.listingStatistics,
    queryFn: () => listingService.getListingStatistics(),
    enabled: options.enabled ?? true,
    staleTime: 5 * MINUTE_MS,
    gcTime: 10 * MINUTE_MS,
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  const countsByCategory = useMemo(() => {
    if (!statistics) return {};

    return {
      VEHICLE: Number(statistics?.vehicleCount ?? 0),
      ELECTRONICS: Number(statistics?.electronicsCount ?? 0),
      REAL_ESTATE: Number(statistics?.realEstateCount ?? 0),
      CLOTHING: Number(statistics?.clothingCount ?? 0),
      BOOKS: Number(statistics?.booksCount ?? 0),
      SPORTS: Number(statistics?.sportsCount ?? 0),
    };
  }, [statistics]);

  return {
    statistics,
    isLoading,
    error,
    refetch,
    countsByCategory,
  };
};
