import { useTranslation } from 'react-i18next';
import { useState, memo } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../common/constants/routes.js';
import FavoriteButton from '../../favorites/components/FavoriteButton.jsx';
import ListingCardActions from './ListingCardActions.jsx';
import { formatListingPrice } from '../../common/formatters.js';
import { LISTING_STATUS, LISTING_TYPES, NON_PURCHASABLE_TYPES } from '../types/index.js';
import { MapPin, Image as ImageIcon, Star, ShoppingBag, Zap, Award, Check } from 'lucide-react';
import { useCart } from '../../cart/hooks/useCart.js';
import { useLoginPrompt } from '../../auth/hooks/useLoginPrompt.js';
import { useComparison } from '../../comparison/hooks/useComparison.js';
import Button from '../../common/components/ui/Button.jsx';
import ListingCardMenu from './ListingCardMenu.jsx';
import { fitCloudinaryUrl } from '../../common/utils/imageOptimizer.js';
import { getListingFavoriteCount } from '../../favorites/favorites.js';

const LOW_STOCK_LIMIT = 10;
// Location decides a vehicle or property visit; for shippable goods the card shows the rating instead.
const LOCATION_TYPES = [LISTING_TYPES.VEHICLE, LISTING_TYPES.REAL_ESTATE];
// Controls and badges over the photo are plain light shapes: a border on a photo adds a line without adding contrast.
const IMAGE_BADGE =
  'inline-flex items-center gap-1 rounded-full bg-background-primary px-2.5 py-1 text-xs font-semibold shadow-sm';
const IMAGE_BUTTON =
  'flex h-10 w-10 items-center justify-center rounded-full bg-background-primary text-text-primary shadow-sm transition-colors duration-150 hover:bg-background-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus';
const SHOW_ON_HOVER =
  'opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 motion-reduce:transition-none';

// Browse card: a square photo, then price, title and one line of metadata directly on the page, without a box.
// The favorite stays visible, "add to cart" shows on hover (a round button on touch), and rarer actions sit in the menu.
const ListingCard = ({
  listing,
  onDeleted,
  showActions = true,
  isOwner,
  currentUserId,
  isInShowcase = false,
  priorityImage = false,
  isSelectable = false,
  isSelected = false,
  onSelectToggle = null,
}) => {
  const { t } = useTranslation();
  const [imageFailed, setImageFailed] = useState(false);
  const promptLogin = useLoginPrompt();
  const stockCount = listing?.quantity != null ? Number(listing.quantity) : null;
  const isOutOfStock = stockCount === 0;
  const isPurchasableListing = Boolean(
    !isOwner && !NON_PURCHASABLE_TYPES.includes(listing?.type) && listing?.status === LISTING_STATUS.ACTIVE,
  );
  const isPurchasable = Boolean(currentUserId && isPurchasableListing);
  const canAddToCart = isPurchasableListing && !isOutOfStock;
  const { addToCart, isAddingToCart, isInCart } = useCart({ loadCartItems: Boolean(currentUserId && canAddToCart) });
  const itemIsInCart = Boolean(currentUserId && canAddToCart && isInCart(listing?.id));
  const { isInComparison } = useComparison();

  if (!listing) return null;

  const detailPath = ROUTES.LISTING_DETAIL(listing.id);
  const isInCompare = isInComparison(listing.id);
  const reviewCount =
    Number(listing.reviewStats?.totalReviews ?? listing.reviewStats?.reviewCount ?? listing.reviewCount ?? 0) || 0;
  const averageRating = Number(listing.reviewStats?.averageRating ?? listing.averageRating ?? 0) || 0;
  const hasCampaign =
    listing.campaignId &&
    listing.campaignPrice != null &&
    parseFloat(listing.campaignPrice) < parseFloat(listing.price);
  const displayPrice = hasCampaign ? listing.campaignPrice : listing.price;
  const discountPct = hasCampaign
    ? Math.round((1 - parseFloat(listing.campaignPrice) / parseFloat(listing.price)) * 100)
    : 0;
  // A single remaining item is the norm for second-hand goods; only multi-unit listings running low are worth flagging.
  const isLowStock = stockCount != null && stockCount > 1 && stockCount < LOW_STOCK_LIMIT;
  const statusLabel =
    {
      [LISTING_STATUS.SOLD]: t('status_sold', 'Satıldı'),
      [LISTING_STATUS.PENDING]: t('listing_status_pending', 'Beklemede'),
    }[listing.status] ?? listing.status;
  const showImage = listing.imageUrl && !imageFailed;
  const showLocation = Boolean(listing.city) && LOCATION_TYPES.includes(listing.type);
  const showRating = reviewCount > 0;

  const cartLabel = itemIsInCart ? t('in_cart', 'Sepette') : t('add_to_cart', 'Sepete Ekle');
  const handleAddToCart = () => {
    if (!currentUserId) promptLogin();
    else if (!itemIsInCart) addToCart(listing.id);
  };
  const CartIcon = itemIsInCart ? Check : ShoppingBag;

  return (
    <article className="group relative flex min-w-0 flex-col gap-2.5">
      {/* Select mode: the whole card toggles selection; the check mirrors the state for sighted users. */}
      {isSelectable && (
        <button
          type="button"
          aria-pressed={isSelected}
          aria-label={listing.title || listing.listingNo}
          className="absolute inset-0 z-40 cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          onClick={() => onSelectToggle?.(listing.id)}
        >
          <span
            className={`absolute left-3 top-3 flex h-6 w-6 items-center justify-center rounded-sm border shadow-sm transition-colors duration-150 ${isSelected ? 'border-accent-teal bg-accent-teal text-text-inverse' : 'border-border bg-background-primary text-transparent'}`}
            aria-hidden
          >
            <Check className="h-4 w-4" strokeWidth={2} />
          </span>
        </button>
      )}

      <div
        className={`relative aspect-square overflow-hidden rounded-lg bg-secondary-200 ${
          isSelected || isInCompare ? 'ring-2 ring-accent-teal ring-offset-2 ring-offset-background-page' : ''
        }`}
      >
        <Link to={detailPath} tabIndex={-1} aria-hidden className="block h-full w-full">
          {showImage ? (
            <img
              src={fitCloudinaryUrl(listing.imageUrl, { width: 480, height: 480 })}
              alt=""
              loading={priorityImage ? 'eager' : 'lazy'}
              fetchPriority={priorityImage ? 'high' : 'auto'}
              decoding="async"
              onError={() => setImageFailed(true)}
              className={`h-full w-full object-contain transition-transform duration-slow ease-out group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none ${isOutOfStock ? 'opacity-50' : ''}`}
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-text-muted">
              <ImageIcon className="h-8 w-8" strokeWidth={1.5} aria-hidden />
            </span>
          )}
        </Link>

        <div className="pointer-events-none absolute left-2 top-2 z-10 flex flex-col items-start gap-1.5">
          {isOutOfStock ? (
            <span className={`${IMAGE_BADGE} text-status-error-text`}>{t('out_of_stock', 'Tükendi')}</span>
          ) : listing.status !== LISTING_STATUS.ACTIVE ? (
            <span className={`${IMAGE_BADGE} text-text-secondary`}>{statusLabel}</span>
          ) : null}
          {isInShowcase && (
            <span className={`${IMAGE_BADGE} text-text-primary`}>
              <Zap className="h-3 w-3 text-status-warning" strokeWidth={1.5} aria-hidden />
              {t('featured', 'Öne Çıkan')}
            </span>
          )}
        </div>

        <div className="absolute right-2 top-2 z-20 flex flex-col items-end gap-1.5">
          {isOwner ? (
            showActions && <ListingCardActions listing={listing} onChanged={onDeleted} className={IMAGE_BUTTON} />
          ) : (
            <FavoriteButton
              listingId={listing.id}
              listing={listing}
              initialIsFavorited={listing.favoriteStats?.isFavorited ?? listing.favoriteStats?.favorited ?? false}
              initialCount={getListingFavoriteCount(listing)}
              showCount={false}
              className={IMAGE_BUTTON}
            />
          )}
          {/* Touch has no hover; these actions are on the listing page there. */}
          <ListingCardMenu
            listing={listing}
            displayPrice={displayPrice}
            isOwner={isOwner}
            canMakeOffer={isPurchasable}
            className={`${IMAGE_BUTTON} ${SHOW_ON_HOVER} data-[state=open]:opacity-100 [@media(hover:none)]:hidden`}
          />
        </div>

        {canAddToCart && (
          <>
            <div className={`absolute inset-x-2 bottom-2 z-10 ${SHOW_ON_HOVER} [@media(hover:none)]:hidden`}>
              <Button onClick={handleAddToCart} disabled={isAddingToCart || itemIsInCart} className="w-full">
                {itemIsInCart && <Check className="h-4 w-4" strokeWidth={2} aria-hidden />}
                {isAddingToCart ? t('adding_to_cart', 'Ekleniyor...') : cartLabel}
              </Button>
            </div>
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={isAddingToCart || itemIsInCart}
              aria-label={cartLabel}
              className={`absolute bottom-2 right-2 z-10 ${IMAGE_BUTTON} [@media(hover:hover)]:hidden ${isAddingToCart ? 'animate-pulse' : ''}`}
            >
              <CartIcon
                className={`h-5 w-5 ${itemIsInCart ? 'text-status-success' : ''}`}
                strokeWidth={1.5}
                aria-hidden
              />
            </button>
          </>
        )}
      </div>

      <Link
        to={detailPath}
        className="block rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
      >
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span
            className={`text-base font-bold tabular-nums tracking-tight sm:text-lg ${isOutOfStock ? 'text-text-tertiary' : 'text-text-price'}`}
          >
            {formatListingPrice(displayPrice, listing.currency)}
          </span>
          {hasCampaign && (
            <span className="text-sm tabular-nums text-text-tertiary line-through">
              {formatListingPrice(listing.price, listing.currency)}
            </span>
          )}
          {hasCampaign && discountPct > 0 && (
            <span className="text-sm font-bold tabular-nums text-status-error-text">
              {t('card_discount', { defaultValue: '%{{percent}} indirim', percent: discountPct })}
            </span>
          )}
        </p>

        <h3 className="mt-0.5 line-clamp-2 text-sm font-medium text-text-primary">{listing.title}</h3>

        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm tabular-nums text-text-tertiary empty:hidden">
          {showLocation && (
            <span className="inline-flex min-w-0 items-center gap-1">
              <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden />
              <span className="truncate">{listing.city}</span>
            </span>
          )}
          {showRating && (
            <span className="inline-flex shrink-0 items-center gap-1">
              <Star className="h-3.5 w-3.5 fill-current text-status-warning" strokeWidth={1.5} aria-hidden />
              <span aria-hidden>
                {averageRating.toFixed(1)} ({reviewCount})
              </span>
              <span className="sr-only">
                {t('listing_rating_aria', {
                  defaultValue: '{{rating}} puan, {{count}} değerlendirme',
                  rating: averageRating.toFixed(1),
                  count: reviewCount,
                })}
              </span>
            </span>
          )}
          {listing.sellerGreatSellerEligible && (
            <Award
              className="h-3.5 w-3.5 shrink-0 text-status-warning"
              strokeWidth={1.5}
              aria-label={t('great_seller')}
            />
          )}
          {isLowStock && !isOwner && (
            <span className="shrink-0 text-status-warning-text">
              {t('only_x_left', { count: stockCount, defaultValue: `Son ${stockCount} adet` })}
            </span>
          )}
        </p>
      </Link>
    </article>
  );
};
ListingCard.displayName = 'ListingCard';
export default memo(
  ListingCard,
  (prevProps, nextProps) =>
    prevProps.listing?.id === nextProps.listing?.id &&
    prevProps.listing?.sellerId === nextProps.listing?.sellerId &&
    prevProps.listing?.status === nextProps.listing?.status &&
    prevProps.listing?.quantity === nextProps.listing?.quantity &&
    prevProps.listing?.sellerGreatSellerEligible === nextProps.listing?.sellerGreatSellerEligible &&
    prevProps.listing?.reviewStats?.totalReviews === nextProps.listing?.reviewStats?.totalReviews &&
    prevProps.listing?.reviewStats?.averageRating === nextProps.listing?.reviewStats?.averageRating &&
    prevProps.listing?.averageRating === nextProps.listing?.averageRating &&
    getListingFavoriteCount(prevProps.listing) === getListingFavoriteCount(nextProps.listing) &&
    prevProps.listing?.favoriteStats?.isFavorited === nextProps.listing?.favoriteStats?.isFavorited &&
    prevProps.isOwner === nextProps.isOwner &&
    prevProps.currentUserId === nextProps.currentUserId &&
    prevProps.showActions === nextProps.showActions &&
    prevProps.isInShowcase === nextProps.isInShowcase &&
    prevProps.priorityImage === nextProps.priorityImage &&
    prevProps.isSelectable === nextProps.isSelectable &&
    prevProps.isSelected === nextProps.isSelected &&
    prevProps.onSelectToggle === nextProps.onSelectToggle,
);
