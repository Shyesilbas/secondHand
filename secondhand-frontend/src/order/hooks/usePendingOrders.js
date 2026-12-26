import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { orderService } from '../services/orderService.js';
import { pickPendingOrders } from '../utils/nextStep.js';
import {
  ORDER_DEFAULTS,
  ORDER_LIST_TABS,
  ORDER_TIME,
  ORDER_VIEW_MODES,
  getOrderTabStatuses,
} from '../constants/orderUiConstants.js';

/** Orders that wait for the viewer, most urgent first. Sellers get the oldest first: its shipping time ends first. */
export const usePendingOrders = (viewMode) => {
  const { user } = useAuthState();
  const isSeller = viewMode === ORDER_VIEW_MODES.SELLER;
  const params = useMemo(
    () => ({
      page: ORDER_DEFAULTS.INITIAL_PAGE,
      size: ORDER_DEFAULTS.INITIAL_PAGE_SIZE,
      sort: isSeller ? 'createdAt' : null,
      direction: isSeller ? 'asc' : ORDER_DEFAULTS.SORT_DIRECTION,
      deliveryMethod: 'ALL',
      statuses: getOrderTabStatuses(ORDER_LIST_TABS.ACTION, viewMode),
      orderNumber: '',
    }),
    [isSeller, viewMode],
  );

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: isSeller ? QUERY_KEYS.sellerOrders.list(user?.id, params) : QUERY_KEYS.orders.my(user?.id, params),
    queryFn: () => {
      const { page, size, sort, direction, deliveryMethod, statuses, orderNumber } = params;
      const fetchOrders = isSeller ? orderService.sellerOrders : orderService.myOrders;
      return fetchOrders(page, size, sort, direction, deliveryMethod, { statuses, orderNumber });
    },
    enabled: !!user?.id,
    staleTime: ORDER_TIME.ORDERS_LIST_STALE_MS,
  });

  const pending = useMemo(() => pickPendingOrders(data?.content, viewMode), [data, viewMode]);
  return { pending, isLoading, isError, refetch };
};
