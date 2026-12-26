import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import ListingCard from '../../listing/components/ListingCard.jsx';
import { ErrorState, SkeletonCard } from '../../common/components/ui/index.js';
import {
  LISTING_GRID_GAP,
  LISTING_ROW_COLUMNS,
  LISTING_ROW_SIZE,
  listingRowItemClass,
} from '../../listing/components/listingGridLayout.js';
import { ROUTES } from '../../common/constants/routes.js';

/** One row of the user's favorites, on the empty cart and under a filled one. */
const CartFavoritesSection = ({ listings, isLoading, error, onRetry, userId }) => {
  const { t } = useTranslation();

  if (!isLoading && !error && listings.length === 0) return null;

  const row = `grid ${LISTING_ROW_COLUMNS} ${LISTING_GRID_GAP}`;

  return (
    <section aria-labelledby="cart-favorites-title">
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <h2 id="cart-favorites-title" className="text-xl font-semibold tracking-tight text-text-primary">
          {t('empty_cart_favorites_title', 'Favorilerinizden')}
        </h2>
        <Link
          to={ROUTES.FAVORITES}
          className="shrink-0 rounded-sm text-sm font-semibold text-text-link transition-colors duration-150 hover:text-text-linkHover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          {t('empty_cart_see_all_favorites', 'Tüm favorileri gör')}
        </Link>
      </div>

      {isLoading ? (
        <div className={row}>
          {Array.from({ length: LISTING_ROW_SIZE }, (_, i) => (
            <div key={i} className={listingRowItemClass(i)}>
              <SkeletonCard />
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState
          size="compact"
          title={t('favorites_load_failed', 'Favoriler yüklenemedi')}
          description={error}
          onRetry={onRetry}
        />
      ) : (
        <div className={row}>
          {listings.slice(0, LISTING_ROW_SIZE).map((listing, index) => (
            <div key={listing.id} className={`min-w-0 ${listingRowItemClass(index)}`}>
              <ListingCard listing={listing} isOwner={userId === listing.sellerId} currentUserId={userId} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

export default CartFavoritesSection;
