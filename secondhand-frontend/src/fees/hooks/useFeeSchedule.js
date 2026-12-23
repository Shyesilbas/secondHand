import { useQuery } from '@tanstack/react-query';
import { feeService } from '../services/feeService.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { HOUR_MS } from '../../common/constants/time.js';

// Fee rules change by configuration only, so a long stale time is enough.
export const useFeeSchedule = () => {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: QUERY_KEYS.fees.schedule,
    queryFn: feeService.getFeeSchedule,
    staleTime: HOUR_MS,
  });
  return { schedule: data ?? null, isLoading, error, refetch };
};
