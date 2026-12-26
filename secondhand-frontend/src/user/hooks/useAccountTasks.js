import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { OFFER_DEFAULTS, OFFER_STATUSES } from '../../offer/offerConstants.js';
import { offerService } from '../../offer/services/offerService.js';
import { ORDER_VIEW_MODES } from '../../order/constants/orderUiConstants.js';
import { usePendingOrders } from '../../order/hooks/usePendingOrders.js';

const isLive = (offer) => !offer.expiresAt || new Date(offer.expiresAt).getTime() > Date.now();
const pickOffers = (page, status) => (page?.content || []).filter((offer) => offer.status === status && isLive(offer));

/**
 * What the user has to do next, from the lists their own pages use: orders to approve or ship, meetups,
 * offers to answer (received, pending) and offers to pay (made, accepted). Most urgent kind first.
 */
export const useAccountTasks = () => {
  const bought = usePendingOrders(ORDER_VIEW_MODES.BUYER);
  const sold = usePendingOrders(ORDER_VIEW_MODES.SELLER);
  const { PAGE, PAGE_SIZE } = OFFER_DEFAULTS;
  const received = useQuery({
    queryKey: QUERY_KEYS.offers.received(PAGE, PAGE_SIZE),
    queryFn: () => offerService.listReceived(PAGE, PAGE_SIZE),
  });
  const made = useQuery({
    queryKey: QUERY_KEYS.offers.made(PAGE, PAGE_SIZE),
    queryFn: () => offerService.listMade(PAGE, PAGE_SIZE),
  });

  const tasks = useMemo(
    () => [
      ...bought.pending.map(({ order, step }) => ({
        key: `buy-${order.id}`,
        kind: 'order',
        viewMode: ORDER_VIEW_MODES.BUYER,
        order,
        step,
      })),
      ...sold.pending.map(({ order, step }) => ({
        key: `sell-${order.id}`,
        kind: 'order',
        viewMode: ORDER_VIEW_MODES.SELLER,
        order,
        step,
      })),
      ...pickOffers(made.data, OFFER_STATUSES.ACCEPTED).map((offer) => ({
        key: `pay-${offer.id}`,
        kind: 'offerToPay',
        offer,
      })),
      ...pickOffers(received.data, OFFER_STATUSES.PENDING).map((offer) => ({
        key: `answer-${offer.id}`,
        kind: 'offerToAnswer',
        offer,
      })),
    ],
    [bought.pending, sold.pending, made.data, received.data],
  );

  const sources = [bought, sold, received, made];
  return {
    tasks,
    isLoading: sources.some((source) => source.isLoading),
    isError: sources.some((source) => source.isError),
    refetch: () => sources.filter((source) => source.isError).forEach((source) => source.refetch()),
  };
};
