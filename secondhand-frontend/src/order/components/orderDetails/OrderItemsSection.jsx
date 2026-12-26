import { useTranslation } from 'react-i18next';
import React from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../common/constants/routes.js';
import { formatCurrency } from '../../../common/formatters.js';
import { ReviewButton } from '../../../reviews/index.js';
import { getCancelRefundReasonLabel } from '../../../common/enums/cancelRefundReasons.js';
import { hasOrderAction } from '../../orderConstants.js';
import { ORDER_ACTIONS } from '../../constants/orderUiConstants.js';
import OrderPhoto from '../shared/OrderPhoto.jsx';

// One line per adjustment: "Partially cancelled (1/2) · Reason: ...". Colour only on the status words.
const Adjustment = ({ label, quantity, total, reason, reasonText, toneClass, reasonLabel }) => (
  <p className="mt-2 text-sm">
    <span className={toneClass}>
      {label} ({quantity}/{total})
    </span>
    {reason ? (
      <span className="text-text-secondary">
        {' · '}
        {reasonLabel}: {reason}
        {reasonText ? ` — "${reasonText}"` : ''}
      </span>
    ) : null}
  </p>
);

const OrderItemRow = ({
  item,
  currency,
  isSellerView,
  showSeller,
  review,
  reviewsLoading,
  canReview,
  onReviewSuccess,
}) => {
  const { t } = useTranslation();
  const listingPath = item.listing?.id ? ROUTES.LISTING_DETAIL(item.listing.id) : null;
  const cancelled = item.cancelledQuantity > 0;
  const refunded = item.refundedQuantity > 0;
  const sellerName = [item.sellerName, item.sellerSurname].filter(Boolean).join(' ');
  // Campaign snapshot computed by the backend at checkout; absent on lines created before it was recorded.
  const hasCampaignDiscount = Number(item.campaignDiscount) > 0 && item.originalUnitPrice != null;
  const thumb = <OrderPhoto src={item.listing?.imageUrl} size={272} className="h-24 w-24 rounded-lg sm:h-32 sm:w-32" />;

  return (
    <li className="flex gap-4 py-5 first:pt-0 last:pb-0 sm:gap-6">
      {listingPath ? (
        <Link
          to={listingPath}
          tabIndex={-1}
          aria-hidden="true"
          className="shrink-0 transition-opacity duration-150 hover:opacity-80"
        >
          {thumb}
        </Link>
      ) : (
        thumb
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="line-clamp-2 text-base font-semibold text-text-primary sm:text-lg">
              {listingPath ? (
                <Link
                  to={listingPath}
                  className="transition-colors duration-150 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus rounded-sm"
                >
                  {item.listing?.title}
                </Link>
              ) : (
                item.listing?.title
              )}
            </h3>
            <p className="mt-0.5 text-sm tabular-nums text-text-secondary">
              {item.quantity} ×{' '}
              {hasCampaignDiscount ? (
                <span className="mr-1 text-text-muted line-through">
                  {formatCurrency(item.originalUnitPrice, currency)}
                </span>
              ) : null}
              {formatCurrency(item.unitPrice, currency)}
            </p>
          </div>
          <span className="shrink-0 text-base font-bold tabular-nums text-text-primary">
            {formatCurrency(item.totalPrice, currency)}
          </span>
        </div>

        {!isSellerView && showSeller && sellerName ? (
          <p className="mt-1 text-sm text-text-tertiary">
            {t('seller', 'Satıcı')}: {sellerName}
          </p>
        ) : null}
        {item.campaignName ? (
          <p className="mt-1 text-sm text-text-tertiary">
            {t('od_campaign', 'Kampanya')}: {item.campaignName}
            {hasCampaignDiscount ? (
              <span className="tabular-nums">
                {' · '}-{formatCurrency(item.campaignDiscount, currency)}
              </span>
            ) : null}
          </p>
        ) : null}

        {cancelled ? (
          <Adjustment
            label={
              item.cancelledQuantity >= item.quantity
                ? t('od_cancelled', 'İptal edildi')
                : t('od_partially_cancelled', 'Kısmen iptal edildi')
            }
            quantity={item.cancelledQuantity}
            total={item.quantity}
            reason={getCancelRefundReasonLabel(t, item.cancelReason)}
            reasonText={item.cancelReasonText}
            reasonLabel={t('od_reason', 'Neden')}
            toneClass="text-status-error-text"
          />
        ) : null}
        {refunded ? (
          <Adjustment
            label={
              item.refundedQuantity >= item.quantity
                ? t('od_refunded', 'İade edildi')
                : t('od_partially_refunded', 'Kısmen iade edildi')
            }
            quantity={item.refundedQuantity}
            total={item.quantity}
            reason={getCancelRefundReasonLabel(t, item.refundReason)}
            reasonText={item.refundReasonText}
            reasonLabel={t('od_reason', 'Neden')}
            toneClass="text-status-warning-text"
          />
        ) : null}

        {!isSellerView ? (
          <div className="mt-3 empty:hidden">
            <ReviewButton
              orderItem={item}
              existingReview={review}
              reviewsLoading={reviewsLoading}
              onReviewCreated={onReviewSuccess}
              canReview={canReview}
            />
          </div>
        ) : null}
      </div>
    </li>
  );
};

export const OrderItemsSection = React.memo(
  ({
    CardComponent: Card,
    items,
    order,
    isSellerView,
    showSellers = false,
    orderReviews,
    reviewsLoading,
    onReviewSuccess,
  }) => {
    const { t } = useTranslation();
    return (
      <Card>
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="text-xl font-semibold tracking-tight text-text-primary">
            {isSellerView ? t('od_sold_items', 'Satılan ürünler') : t('od_order_items', 'Sipariş ürünleri')}
          </h2>
          <span className="text-sm tabular-nums text-text-tertiary">
            {t('od_items_count', { defaultValue: '{{count}} ürün', count: items.length })}
          </span>
        </div>
        <ul className="divide-y divide-border-light">
          {items.map((item, idx) => {
            const rawId = item?.id ?? item?.orderItemId;
            const reviewKey = rawId === undefined || rawId === null || rawId === '' ? null : String(rawId);
            return (
              <OrderItemRow
                key={reviewKey || `row-${idx}`}
                item={item}
                currency={order.currency}
                isSellerView={isSellerView}
                showSeller={showSellers}
                review={reviewKey ? orderReviews[reviewKey] : null}
                reviewsLoading={reviewsLoading}
                canReview={hasOrderAction(order, ORDER_ACTIONS.REVIEW)}
                onReviewSuccess={onReviewSuccess}
              />
            );
          })}
        </ul>
      </Card>
    );
  },
);
OrderItemsSection.displayName = 'OrderItemsSection';
