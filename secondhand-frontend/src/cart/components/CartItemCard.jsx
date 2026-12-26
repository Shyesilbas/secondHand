import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Minus, Plus, Star, X } from 'lucide-react';
import { formatCurrency } from '../../common/formatters.js';
import { useUserReviewStats } from '../../reviews/hooks/useReviews.js';
import { ROUTES } from '../../common/constants/routes.js';
import { Button } from '../../common/components/ui/index.js';
import Skeleton from '../../common/components/ui/Skeleton.jsx';
import { fitCloudinaryUrl } from '../../common/utils/imageOptimizer.js';
import { hasCampaignOnLine } from '../utils/pricedLines.js';

const CartItemCard = ({
  item,
  pricedLine,
  isRepricing = false,
  onQuantityChange,
  onRemoveItem,
  isUpdating,
  isRemoving,
}) => {
  const { t } = useTranslation();

  const handleQuantityChange = (newQuantity) => {
    if (newQuantity < 1) return;
    const max = item?.listing?.quantity;
    if (max != null && Number.isFinite(Number(max)) && newQuantity > Number(max)) {
      onQuantityChange(item.listing.id, Number(max));
      return;
    }
    onQuantityChange(item.listing.id, newQuantity);
  };

  const handleRemove = () => {
    onRemoveItem(item.listing.id);
  };

  // Prices come from the backend pricing preview. While a new preview loads, a line whose quantity still matches
  // keeps its last price dimmed; a line priced for another quantity shows a skeleton instead of a wrong amount.
  const lineMatchesCart = Boolean(pricedLine) && pricedLine.quantity === item.quantity;
  const shownLine = lineMatchesCart ? pricedLine : null;
  const hasCampaign = hasCampaignOnLine(shownLine);
  const currency = item.listing?.currency;

  const sellerName =
    [item.listing?.sellerName, item.listing?.sellerSurname].filter(Boolean).join(' ') ||
    item.listing?.sellerName ||
    t('seller', 'Satıcı');
  const sellerId = item.listing?.sellerId;

  const { stats: sellerStats } = useUserReviewStats(sellerId);
  const sellerRating = sellerStats?.averageRating || 0;
  const sellerTotalReviews = sellerStats?.totalReviews || 0;

  const maxStock = item?.listing?.quantity;
  const isLowStock =
    maxStock != null && Number.isFinite(Number(maxStock)) && Number(maxStock) > 0 && Number(maxStock) < 5;

  const detailUrl = item.listing?.id ? ROUTES.LISTING_DETAIL(item.listing.id) : null;
  const itemTitle = item.listing?.title || t('item', 'ürün');

  return (
    <article className="py-6">
      <div className="flex gap-4 sm:gap-6">
        {/* Thumbnail */}
        <div className="relative shrink-0">
          {detailUrl ? (
            <Link
              to={detailUrl}
              className="block overflow-hidden rounded-lg bg-secondary-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              {item.listing?.imageUrl ? (
                <img
                  src={fitCloudinaryUrl(item.listing.imageUrl, { width: 288, height: 288 })}
                  alt={itemTitle}
                  loading="lazy"
                  className="h-24 w-24 object-contain sm:h-36 sm:w-36"
                  onError={(e) => {
                    e.target.style.display = 'none';
                    if (e.target.nextSibling) e.target.nextSibling.style.display = 'flex';
                  }}
                />
              ) : null}
              <div
                className={`h-24 w-24 items-center justify-center bg-secondary-200 sm:h-36 sm:w-36 ${
                  item.listing?.imageUrl ? 'hidden' : 'flex'
                }`}
              >
                <span className="text-sm font-semibold text-text-tertiary">
                  {item.listing?.title?.charAt(0)?.toUpperCase() || '?'}
                </span>
              </div>
            </Link>
          ) : (
            <div className="flex h-24 w-24 items-center justify-center rounded-lg bg-secondary-200 text-sm font-semibold text-text-tertiary sm:h-36 sm:w-36">
              {item.listing?.title?.charAt(0)?.toUpperCase() || '?'}
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <div>
            {/* Title & Remove */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                {detailUrl ? (
                  <Link
                    to={detailUrl}
                    className="line-clamp-2 text-base font-semibold sm:text-lg text-text-primary transition-colors duration-150 hover:text-text-link focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
                  >
                    {item.listing?.title}
                  </Link>
                ) : (
                  <p className="line-clamp-2 text-base font-semibold sm:text-lg text-text-primary">
                    {item.listing?.title}
                  </p>
                )}

                {/* Seller & Meta */}
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-text-tertiary">
                  {sellerId ? (
                    <Link
                      to={ROUTES.USER_PROFILE(sellerId)}
                      className="transition-colors duration-150 hover:text-text-primary hover:underline"
                    >
                      {sellerName}
                    </Link>
                  ) : (
                    <span>{sellerName}</span>
                  )}

                  {sellerTotalReviews > 0 && (
                    <span className="inline-flex items-center gap-0.5 tabular-nums text-text-tertiary">
                      <span aria-hidden>·</span>
                      <Star
                        className="h-3.5 w-3.5 fill-status-warning text-status-warning"
                        aria-hidden
                        strokeWidth={1.5}
                      />
                      <span>{sellerRating.toFixed(1)}</span>
                      <span>({sellerTotalReviews})</span>
                    </span>
                  )}

                  {item.listing?.city && <span className="text-text-tertiary">· {item.listing.city}</span>}
                </div>
              </div>

              {/* Remove button */}
              <Button
                variant="ghost"
                size="icon"
                onClick={handleRemove}
                disabled={isRemoving}
                className="-mr-2 -mt-1 !h-10 !w-10 shrink-0"
                aria-label={t('remove_item_from_cart', {
                  defaultValue: '{{title}} ürününü sepetten kaldır',
                  title: itemTitle,
                })}
              >
                <X className="h-5 w-5" strokeWidth={1.5} aria-hidden />
              </Button>
            </div>

            {(isLowStock || hasCampaign) && (
              <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm font-semibold">
                {hasCampaign && (
                  <span className="text-status-error-text">
                    {shownLine?.appliedCampaign?.name || t('campaign', 'Kampanya')}
                  </span>
                )}
                {isLowStock && (
                  <span className="tabular-nums text-status-warning-text">
                    {t('stock_last_n', { defaultValue: 'Son {{count}} adet', count: Number(maxStock) })}
                  </span>
                )}
              </p>
            )}
          </div>

          {/* Bottom Bar: Stepper & Price */}
          <div className="mt-3 flex flex-wrap items-end justify-between gap-3 pt-1">
            {/* Quantity Stepper */}
            <div className="inline-flex h-10 items-center rounded-full bg-background-tertiary">
              <button
                type="button"
                onClick={() => handleQuantityChange(item.quantity - 1)}
                disabled={isUpdating || item.quantity <= 1}
                className="flex h-10 w-10 items-center justify-center rounded-full text-text-primary transition-colors duration-150 hover:bg-secondary-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus disabled:opacity-40 disabled:hover:bg-transparent"
                aria-label={t('decrease_item_quantity', {
                  defaultValue: '{{title}} adedini azalt',
                  title: itemTitle,
                })}
              >
                <Minus className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              </button>
              <span className="min-w-6 text-center text-base font-bold tabular-nums text-text-primary">
                {item.quantity}
              </span>
              <button
                type="button"
                onClick={() => handleQuantityChange(item.quantity + 1)}
                disabled={
                  isUpdating ||
                  (maxStock != null && Number.isFinite(Number(maxStock)) && item.quantity >= Number(maxStock))
                }
                className="flex h-10 w-10 items-center justify-center rounded-full text-text-primary transition-colors duration-150 hover:bg-secondary-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus disabled:opacity-40 disabled:hover:bg-transparent"
                aria-label={t('increase_item_quantity', {
                  defaultValue: '{{title}} adedini artır',
                  title: itemTitle,
                })}
              >
                <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              </button>
            </div>

            {/* Price display */}
            {shownLine ? (
              <div
                className={`text-right transition-opacity duration-150 ${isRepricing ? 'opacity-50' : ''}`}
                aria-busy={isRepricing}
              >
                <div className="flex items-baseline justify-end gap-1.5">
                  {hasCampaign && (
                    <span className="text-sm tabular-nums text-text-tertiary line-through">
                      {formatCurrency(shownLine.originalLineTotal, currency)}
                    </span>
                  )}
                  <span className="text-lg font-bold tabular-nums tracking-tight text-text-price sm:text-xl">
                    {formatCurrency(shownLine.lineSubtotal, currency)}
                  </span>
                </div>
                {shownLine.quantity > 1 && (
                  <p className="mt-0.5 text-sm tabular-nums text-text-tertiary">
                    {shownLine.quantity} × {formatCurrency(shownLine.campaignUnitPrice, currency)}
                  </p>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-end gap-1" aria-busy="true">
                <Skeleton className="h-6 w-24" />
                {item.quantity > 1 && <Skeleton className="h-3 w-16" />}
              </div>
            )}
          </div>

          {/* Notes if present */}
          {item.notes && (
            <div className="mt-3 text-sm text-text-secondary">
              <span className="mr-1 font-semibold text-text-primary">{t('note', 'Not:')}</span>
              {item.notes}
            </div>
          )}
        </div>
      </div>
    </article>
  );
};

export default CartItemCard;
