import { useTranslation } from 'react-i18next';
import { useSellerToShipCount } from '../../../../order/hooks/useSellerToShipCount.js';

/** Orders waiting for the user: deliveries to confirm as a buyer, parcels to ship as a seller. */
export const useOrderAttention = (orderCount = 0) => {
  const { t } = useTranslation();
  const toShipCount = useSellerToShipCount();

  // Keyed by the `key` of the menu item the count belongs to.
  const statuses = {
    ...(orderCount > 0 && {
      orders: { count: orderCount, label: t('orders_awaiting_confirmation', 'Onay bekleyen teslimatın var') },
    }),
    ...(toShipCount > 0 && {
      sold: {
        count: toShipCount,
        label: t('orders_to_ship_count', {
          defaultValue: '{{count}} sipariş kargolanmayı bekliyor',
          count: toShipCount,
        }),
      },
    }),
  };
  const waiting = Object.values(statuses);

  return {
    statuses,
    total: waiting.reduce((sum, { count }) => sum + count, 0),
    label: waiting.map(({ label }) => label).join(', '),
  };
};
