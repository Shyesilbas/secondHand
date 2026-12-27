import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';

/** Refreshes everything an order change can touch: lists, counts, details, escrow, payments and the wallet. */
export const useOrderRefresh = () => {
  const queryClient = useQueryClient();
  return useCallback(() => {
    [
      QUERY_KEYS.orders.all,
      QUERY_KEYS.sellerOrders.all,
      QUERY_KEYS.escrow.all,
      QUERY_KEYS.payments.all,
      QUERY_KEYS.ewallet.all,
    ].forEach((queryKey) => queryClient.invalidateQueries({ queryKey }));
  }, [queryClient]);
};
