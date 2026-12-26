import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import ErrorState from '../../../common/components/ui/ErrorState.jsx';
import { SkeletonCard } from '../../../common/components/ui/Skeleton.jsx';
import { QUERY_KEYS } from '../../../common/constants/queryKeys.js';
import { ROUTES } from '../../../common/constants/routes.js';
import { MINUTE_MS } from '../../../common/constants/time.js';
import { formatListingPrice } from '../../../common/formatters.js';
import { normalizeArrayResponse } from '../../../common/utils/normalizeArrayResponse.js';
import { useRestrictionFlags } from '../../../complaint/hooks/useComplaints.js';
import { getListingFavoriteCount } from '../../../favorites/favorites.js';
import { listingService } from '../../../listing/services/listingService.js';
import { LISTING_STATUS } from '../../../listing/types/index.js';
import OrderPhoto from '../../../order/components/shared/OrderPhoto.jsx';

const LISTING_COUNT = 4;
const TILE =
  'flex aspect-square flex-col items-center justify-center gap-2.5 rounded-lg bg-background-tertiary p-4 text-center';

const ListingTile = ({ listing }) => {
  const { t } = useTranslation();
  const status = {
    [LISTING_STATUS.ACTIVE]: t('status_active', 'Aktif'),
    [LISTING_STATUS.INACTIVE]: t('status_inactive', 'Pasif'),
    [LISTING_STATUS.SOLD]: t('status_sold', 'Satıldı'),
    [LISTING_STATUS.PENDING]: t('listing_status_pending', 'Beklemede'),
    [LISTING_STATUS.DRAFT]: t('status_draft', 'Taslak'),
  }[listing.status];
  const favorites = getListingFavoriteCount(listing);
  return (
    <Link
      to={ROUTES.LISTING_DETAIL(listing.id)}
      className="group block min-w-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
    >
      <OrderPhoto src={listing.imageUrl} size={480} className="aspect-square w-full rounded-lg" />
      <p className="mt-2.5 text-lg font-bold tabular-nums tracking-tight text-text-primary">
        {formatListingPrice(listing.price, listing.currency)}
      </p>
      <h3 className="truncate text-sm font-medium text-text-primary group-hover:underline">{listing.title}</h3>
      <p className="mt-0.5 text-sm tabular-nums text-text-tertiary">
        {[status, favorites > 0 && t('hub_listing_favorites', { defaultValue: '{{total}} favori', total: favorites })]
          .filter(Boolean)
          .join(' · ')}
      </p>
    </Link>
  );
};

/** The user's newest listings and the way to add one. */
const AccountHubListings = ({ userId }) => {
  const { t } = useTranslation();
  const { canCreateListings } = useRestrictionFlags();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: QUERY_KEYS.listings.mine(userId, {
      page: 0,
      size: LISTING_COUNT,
      listingType: null,
      title: null,
      status: null,
    }),
    queryFn: () => listingService.getMyListings(0, LISTING_COUNT),
    enabled: Boolean(userId),
    staleTime: 2 * MINUTE_MS,
  });
  const listings = normalizeArrayResponse(data?.data || data);

  return (
    <section>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-xl font-semibold tracking-tight text-text-primary">
          {t('hub_listings_title', 'İlanların')}
        </h2>
        <Link
          to={ROUTES.MY_LISTINGS}
          className="shrink-0 text-sm font-semibold text-text-link hover:text-text-linkHover"
        >
          {t('view_all', 'Tümünü Gör')}
        </Link>
      </div>
      {isError ? (
        <ErrorState
          size="compact"
          title={t('listings_load_failed', 'İlanlar yüklenemedi.')}
          onRetry={() => refetch()}
        />
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-5">
          {isLoading
            ? Array.from({ length: LISTING_COUNT }, (_, i) => <SkeletonCard key={i} />)
            : listings.map((listing) => <ListingTile key={listing.id} listing={listing} />)}
          {canCreateListings ? (
            <Link
              to={ROUTES.CREATE_LISTING}
              className={`${TILE} font-bold text-text-primary transition-colors duration-150 hover:bg-secondary-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus`}
            >
              <Plus className="h-7 w-7" strokeWidth={1.5} aria-hidden />
              {t('new_listing', 'Yeni İlan')}
            </Link>
          ) : (
            <p className={`${TILE} text-sm text-text-secondary`}>{t('listing_restricted_hint')}</p>
          )}
        </div>
      )}
    </section>
  );
};

export default AccountHubListings;
