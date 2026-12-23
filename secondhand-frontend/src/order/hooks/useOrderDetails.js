import { useQuery, useQueryClient } from '@tanstack/react-query';
import { orderService } from '../services/orderService.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { SECOND_MS, MINUTE_MS } from '../../common/constants/time.js';

export const useOrderDetails = (orderId, isSellerView = false, options = {}) => {
  const queryClient = useQueryClient();

  const queryKey = QUERY_KEYS.orders.detail(orderId, isSellerView);

  const queryFn = async () => {
    if (!orderId) return null;
    return isSellerView
      ? await orderService.getSellerOrderById(orderId)
      : await orderService.getById(orderId);
  };

  const { data, isLoading, error, refetch } = useQuery({
    queryKey,
    queryFn,
    enabled: !!orderId && options.enabled !== false,
    staleTime: 30 * SECOND_MS,
    gcTime: 5 * MINUTE_MS,
    ...options,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey });
  };

  return {
    order: data,
    isLoading,
    error: error ? getErrorMessage(error, 'Sipariş detayları yüklenemedi.') : null,
    refetch,
    invalidate,
  };
};
