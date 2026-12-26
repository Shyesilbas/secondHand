import { useQuery } from '@tanstack/react-query';
import { userService } from '../services/userService.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { MINUTE_MS } from '../../common/constants/time.js';

const STALE_MS = 5 * MINUTE_MS;

/** Public Great Seller rozeti verisi — listing detay ve profil paylaşımı. */
export function useGreatSellerStatus(userId, options = {}) {
  const enabled = Boolean(userId);
  return useQuery({
    queryKey: QUERY_KEYS.users.greatSellerStatus(userId),
    queryFn: () => userService.getGreatSellerStatus(userId),
    enabled,
    staleTime: STALE_MS,
    ...options,
  });
}
