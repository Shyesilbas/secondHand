import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/common/constants/routes';
import { formatCurrency } from '@/common/formatters';
import { fitCloudinaryUrl } from '@/common/utils/imageOptimizer.js';
import { DASHBOARD_CURRENCY } from '../dashboardConstants.js';

/** Favorited listings that are on a campaign now; each tile opens the listing. */
const PriceDropWatchlist = ({ priceDrops = [] }) => {
  const { t } = useTranslation();

  return (
    <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-4">
      {priceDrops.map((item) => (
        <li key={item.listingId}>
          <Link to={ROUTES.LISTING_DETAIL(item.listingId)} className="group block">
            <img
              src={fitCloudinaryUrl(item.imageUrl, { width: 400, height: 400 })}
              alt=""
              className="aspect-square w-full rounded-lg bg-secondary-200 object-contain"
            />
            <p className="mt-2 truncate text-sm text-text-primary group-hover:underline">{item.title}</p>
            <p className="text-base font-bold tracking-tight tabular-nums text-text-price">
              {formatCurrency(item.currentPrice, DASHBOARD_CURRENCY)}
            </p>
            <p className="truncate text-sm text-status-success-text">
              {item.campaignName || t('dash_on_campaign', 'Kampanyada')}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
};

export default PriceDropWatchlist;
