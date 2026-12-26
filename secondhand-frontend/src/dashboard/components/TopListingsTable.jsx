import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Package } from 'lucide-react';
import { ROUTES } from '../../common/constants/routes.js';
import { formatCurrency } from '../../common/formatters.js';
import { fitCloudinaryUrl } from '../../common/utils/imageOptimizer.js';
import { CardEmpty } from './DashboardUi.jsx';
import { DASHBOARD_CURRENCY } from '../dashboardConstants.js';

/** Best-selling listings in the period: rank, photo, title, sales and revenue. */
const TopListingsTable = ({ listings = [] }) => {
  const { t } = useTranslation();

  if (!listings.length) {
    return <CardEmpty>{t('dash_no_sales', 'Bu dönemde satış yok.')}</CardEmpty>;
  }

  return (
    <ol className="divide-y divide-border-light">
      {listings.map((listing, index) => (
        <li key={listing.listingId}>
          <Link
            to={ROUTES.LISTING_DETAIL(listing.listingId)}
            className="group flex items-center gap-4 rounded-sm py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            <span className="w-4 shrink-0 text-right text-sm tabular-nums text-text-tertiary">{index + 1}</span>
            {listing.mainImageUrl ? (
              <img
                src={fitCloudinaryUrl(listing.mainImageUrl, { width: 160, height: 160 })}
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
                {listing.title}
              </p>
              <p className="text-sm tabular-nums text-text-tertiary">
                {t('dash_sale_count', { defaultValue: '{{count}} satış', count: listing.orderCount || 0 })}
                {listing.averageRating > 0 && ` · ${listing.averageRating.toFixed(1)} puan`}
              </p>
            </div>
            <span className="shrink-0 text-base font-bold tracking-tight tabular-nums text-text-primary">
              {formatCurrency(listing.revenue, DASHBOARD_CURRENCY)}
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
};

export default TopListingsTable;
