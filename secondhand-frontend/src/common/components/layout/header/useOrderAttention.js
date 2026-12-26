import { useTranslation } from 'react-i18next';
import { useSellerToShipCount } from '../../../../order/hooks/useSellerToShipCount.js';

const cap = (count) => (count > 99 ? '99+' : count);

/** Orders waiting for the user: deliveries to confirm as a buyer, parcels to ship as a seller. */
export const useOrderAttention = (orderCount = 0) => {
  const { t } = useTranslation();
  const toShipCount = useSellerToShipCount();
  const toShipLabel = t('orders_to_ship_count', {
    defaultValue: '{{count}} sipariş kargolanmayı bekliyor',
    count: toShipCount,
  });

  // Keyed by the `getListingsMenuItems` entry the count belongs to.
  const statuses = {
    ...(orderCount > 0 && {
      orders: { value: cap(orderCount), label: t('orders_awaiting_confirmation', 'Onay bekleyen teslimatın var') },
    }),
    ...(toShipCount > 0 && { sold: { value: cap(toShipCount), label: toShipLabel } }),
  };

  return {
    statuses,
    needsAttention: orderCount > 0 || toShipCount > 0,
    toShipLabel: toShipCount > 0 ? toShipLabel : null,
  };
};
