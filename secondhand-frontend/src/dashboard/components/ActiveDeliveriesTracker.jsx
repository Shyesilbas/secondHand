import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ChevronRight, Package } from 'lucide-react';
import { ROUTES } from '@/common/constants/routes';
import { formatCurrency } from '@/common/formatters';
import { fitCloudinaryUrl } from '@/common/utils/imageOptimizer.js';
import { DASHBOARD_CURRENCY, ORDER_STATUS_ROWS } from '../dashboardConstants.js';

const statusRow = (status) => ORDER_STATUS_ROWS.find((r) => r.key === status) || ORDER_STATUS_ROWS[1];

/** Orders on their way to the buyer; each row opens its shipment page. */
const ActiveDeliveriesTracker = ({ activeDeliveries = [] }) => {
  const { t } = useTranslation();

  return (
    <ul className="divide-y divide-border-light">
      {activeDeliveries.map((delivery) => {
        const status = statusRow(delivery.status);
        return (
          <li key={delivery.orderId || delivery.orderNumber}>
            <Link
              to={delivery.orderId ? ROUTES.PROFILE_ORDER_SHIPMENT(delivery.orderId) : ROUTES.MY_ORDERS}
              className="group flex items-center gap-4 rounded-sm py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              {delivery.listingImageUrl ? (
                <img
                  src={fitCloudinaryUrl(delivery.listingImageUrl, { width: 160, height: 160 })}
                  alt=""
                  className="h-16 w-16 shrink-0 rounded-md bg-secondary-200 object-contain"
                />
              ) : (
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md bg-secondary-200">
                  <Package className="h-4 w-4 text-text-muted" strokeWidth={1.5} aria-hidden />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-semibold text-text-primary group-hover:underline">
                  {delivery.listingTitle}
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 text-sm text-text-tertiary">
                  <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} aria-hidden />
                  <span className="text-text-secondary">
                    {t(`dash_status_${status.key.toLowerCase()}`, status.label)}
                  </span>
                  {delivery.sellerName && <span className="truncate">· {delivery.sellerName}</span>}
                </p>
              </div>
              <span className="shrink-0 text-base font-bold tracking-tight tabular-nums text-text-primary">
                {formatCurrency(delivery.price, DASHBOARD_CURRENCY)}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-text-muted" strokeWidth={1.5} aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );
};

export default ActiveDeliveriesTracker;
