import { useTranslation } from 'react-i18next';
import { useState, lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Image as ImageIcon } from 'lucide-react';
import { EmptyState, Modal, Skeleton, Tabs } from '../../common/components/ui/index.js';
import { buttonClasses } from '../../common/components/ui/buttonStyles.js';
import usePriceHistory from '../hooks/usePriceHistory.js';
import { formatCurrency } from '../../common/formatters.js';
import { ROUTES } from '../../common/constants/routes.js';
import ExchangeRatesTab from './ExchangeRatesTab.jsx';
import ViewStatisticsCard from './ViewStatisticsCard.jsx';
import { fitCloudinaryUrl } from '../../common/utils/imageOptimizer.js';

const PriceHistoryTab = lazy(() => import('./PriceHistoryTab.jsx'));

const INSIGHT_TABS = [
  { id: 'history', labelKey: 'price_history', label: 'Fiyat geçmişi' },
  { id: 'exchange', labelKey: 'insight_currency', label: 'Döviz karşılığı' },
  { id: 'views', labelKey: 'insight_audience', label: 'İzlenme', ownerOnly: true },
];

/**
 * Price history, currency conversion and (for the owner) view counts of one listing.
 * `onListingPage` drops the listing summary and the link to the page the dialog was opened from.
 */
const ListingInfoModal = ({
  isOpen,
  onClose,
  listing,
  displayPrice,
  isOwner,
  viewStats: viewStatsProp,
  onListingPage = false,
}) => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('history');
  const [brokenImageUrl, setBrokenImageUrl] = useState(null);
  const listingId = listing?.id;
  const { priceHistory, loading, error } = usePriceHistory(listingId, { enabled: isOpen });

  if (!isOpen || !listing) return null;

  const viewStats = viewStatsProp ?? listing.viewStats ?? null;
  const currency = listing.currency ?? 'TRY';
  const price = Number(displayPrice ?? listing.price) || 0;
  const listPrice = Number(listing.price) || 0;
  const title = listing.title ?? t('listing', 'İlan');
  const tabs = INSIGHT_TABS.filter((tab) => !tab.ownerOnly || isOwner).map((tab) => ({
    ...tab,
    label: t(tab.labelKey, tab.label),
  }));
  const active = tabs.some((tab) => tab.id === activeTab) ? activeTab : 'history';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('listing_insights', 'İlan İçgörüleri')}
      size="xl"
      footer={
        onListingPage ? null : (
          <Link to={ROUTES.LISTING_DETAIL(listing.id)} onClick={onClose} className={buttonClasses('primary')}>
            {t('open_full_page')}
          </Link>
        )
      }
    >
      {!onListingPage && (
        <div className="flex items-center gap-4">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md bg-secondary-200 text-text-muted">
            {listing.imageUrl && listing.imageUrl !== brokenImageUrl ? (
              <img
                src={fitCloudinaryUrl(listing.imageUrl, { width: 160, height: 160 })}
                alt=""
                className="h-full w-full object-contain"
                onError={() => setBrokenImageUrl(listing.imageUrl)}
              />
            ) : (
              <ImageIcon className="h-6 w-6" strokeWidth={1.5} aria-hidden />
            )}
          </div>
          <div className="min-w-0">
            <p className="line-clamp-2 text-base font-semibold text-text-primary">{title}</p>
            <p className="mt-0.5 flex flex-wrap items-baseline gap-2 tabular-nums">
              <span className="text-xl font-bold tracking-tight text-text-price">
                {formatCurrency(price, currency)}
              </span>
              {listPrice > price && (
                <span className="text-sm text-text-tertiary line-through">{formatCurrency(listPrice, currency)}</span>
              )}
            </p>
          </div>
        </div>
      )}

      <Tabs
        variant="segmented"
        ariaLabel={t('listing_insights', 'İlan İçgörüleri')}
        className={onListingPage ? '' : 'mt-5'}
        items={tabs}
        activeKey={active}
        onChange={setActiveTab}
      />

      {/* Tabs differ in height; the floor keeps the dialog from jumping when they change. */}
      <div className="min-h-96 pt-6">
        {active === 'history' && (
          <Suspense fallback={<Skeleton className="h-56 w-full" />}>
            <PriceHistoryTab priceHistory={priceHistory} loading={loading} error={error} currency={currency} />
          </Suspense>
        )}
        {active === 'exchange' && (
          <ExchangeRatesTab key={`${listingId}-${currency}-${price}`} price={price} currency={currency} />
        )}
        {active === 'views' &&
          (viewStats ? (
            <ViewStatisticsCard viewStats={viewStats} periodDays={viewStats.periodDays || 7} />
          ) : (
            <EmptyState
              icon={Eye}
              title={t('no_view_data')}
              description={t('open_the_full_listing_to_collect_views')}
            />
          ))}
      </div>
    </Modal>
  );
};

export default ListingInfoModal;
