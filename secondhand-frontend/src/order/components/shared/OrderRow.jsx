import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { QUERY_KEYS } from '../../../common/constants/queryKeys.js';
import { HOUR_MS, SECOND_MS } from '../../../common/constants/time.js';
import { ROUTES } from '../../../common/constants/routes.js';
import { formatCurrency, formatLongDate } from '../../../common/formatters.js';
import { Badge, Skeleton } from '../../../common/components/ui/index.js';
import { buttonClasses } from '../../../common/components/ui/buttonStyles.js';
import { orderService } from '../../services/orderService.js';
import { ORDER_STATUSES, ORDER_VIEW_MODES, SELLER_TO_SHIP_STATUSES } from '../../constants/orderUiConstants.js';
import { ORDER_NEXT_STEPS as STEP, getOrderNextStep } from '../../utils/nextStep.js';
import { getBuyerName, getOrderTitle, orderDetailPath } from '../../utils/orderDisplay.js';
import { getOrderStatusBadgeVariant, getOrderStatusLabel } from '../../utils/statusPresentation.js';
import OrderPhoto from './OrderPhoto.jsx';
import ShipDeadline from './ShipDeadline.jsx';

const CLOSED_STATUSES = [ORDER_STATUSES.CANCELLED, ORDER_STATUSES.REFUNDED];

export const OrderRowSkeleton = () => (
  <div className="flex items-center gap-4 py-5 sm:gap-6">
    <Skeleton className="h-20 w-20 shrink-0 rounded-lg sm:h-24 sm:w-24" />
    <div className="flex-1 space-y-2.5">
      <Skeleton className="h-6 w-28 rounded-full" />
      <Skeleton className="h-5 w-64 max-w-full" />
      <Skeleton className="h-4 w-40" />
    </div>
    <Skeleton className="hidden h-7 w-24 sm:block" />
  </div>
);

// Release time is the backend `autoCompleteAt`; the release itself is the COMPLETED status.
const escrowHint = (order, t) => {
  if (order.status === ORDER_STATUSES.COMPLETED) return t('orders_ui_escrow_released', 'Otomatik aktarıldı.');
  if (!order.autoCompleteAt) return t('orders_ui_escrow_awaiting_delivery', 'Teslimat onaylandıktan sonra aktarılır.');
  const hours = Math.max(1, Math.ceil((new Date(order.autoCompleteAt).getTime() - Date.now()) / HOUR_MS));
  return t('orders_ui_escrow_releases_in', { defaultValue: '~{{hours}} saat içinde aktarılacak.', hours });
};

/** One order as a boxless line: photo, status, item, amount and the viewer's next step. The whole line opens the order. */
const OrderRow = memo(({ order, viewMode, enums, isReviewed, onComplete, onReview }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const isBuyer = viewMode === ORDER_VIEW_MODES.BUYER;
  const items = order.orderItems || [];
  const title = getOrderTitle(order, t);
  const extraCount = Math.max(items.length - 1, 0);
  const quantity = items.length === 1 ? Number(items[0].quantity) || 1 : 1;
  const currency = order.currency || 'TRY';
  const isClosed = CLOSED_STATUSES.includes(order.status);
  // Seller rows show the backend sellerTotal (this seller's escrow share), never a client-side sum.
  const total = parseFloat(isBuyer ? order.totalAmount : order.sellerTotal) || 0;
  const counterpart = isBuyer ? order.sellerFullName : getBuyerName(order);
  const escrowAmount = !isBuyer && !isClosed ? parseFloat(order.escrowAmount) || 0 : 0;
  const detailPath = orderDetailPath(order.id, viewMode);
  const step = getOrderNextStep(order, viewMode, { isReviewed });

  const prefetch = () =>
    queryClient.prefetchQuery({
      queryKey: QUERY_KEYS.orders.detail(String(order.id), !isBuyer),
      queryFn: () => (isBuyer ? orderService.getById(order.id) : orderService.getSellerOrderById(order.id)),
      staleTime: 30 * SECOND_MS,
    });

  const buttonProps = {
    [STEP.COMPLETE]: {
      label: t('orders_ui_confirm_receipt', 'Teslim aldım, onayla'),
      onClick: () => onComplete(order.id),
    },
    [STEP.REVIEW]: { label: t('orders_ui_review_now', 'Değerlendir'), onClick: () => onReview(order) },
    [STEP.TRACK]: {
      label: t('orders_ui_track_shipment', 'Kargoyu takip et'),
      to: ROUTES.PROFILE_ORDER_SHIPMENT(order.id),
    },
    [STEP.MEETUP_CODE]: { label: t('orders_ui_meetup_code', 'Buluşma kodu'), to: detailPath },
    [STEP.CONFIRM_HANDOVER]: { label: t('orders_ui_confirm_handover', 'Teslimatı onayla'), to: detailPath },
    [STEP.SHIP]: { label: t('orders_ui_ship_order', 'Kargoya ver'), to: detailPath },
    [STEP.VERIFY_MEETUP]: { label: t('orders_ui_enter_meetup_code', 'Buluşma kodunu gir'), to: detailPath },
  }[step];

  return (
    <article
      className="group relative flex flex-wrap items-center gap-x-4 gap-y-4 py-5 sm:flex-nowrap sm:gap-x-6"
      onMouseEnter={prefetch}
    >
      <OrderPhoto
        src={items[0]?.listing?.imageUrl}
        className={`h-20 w-20 rounded-lg sm:h-24 sm:w-24 ${isClosed ? 'opacity-60' : ''}`}
      />

      <div className="min-w-0 flex-1">
        <Badge variant={getOrderStatusBadgeVariant(order.status)}>{getOrderStatusLabel(t, enums, order.status)}</Badge>
        <h3 className="mt-2 text-base font-semibold text-text-primary sm:text-lg">
          <Link
            to={detailPath}
            className="line-clamp-2 rounded-sm after:absolute after:inset-0 group-hover:underline focus-visible:outline-none focus-visible:after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-border-focus"
          >
            {title}
            {quantity > 1 && ` × ${quantity}`}
            {extraCount > 0 && (
              <span className="ml-1.5 font-normal text-text-tertiary">
                {t('orders_ui_more_items', { defaultValue: '+{{count}} ürün', count: extraCount })}
              </span>
            )}
          </Link>
        </h3>
        <p className="mt-0.5 text-sm tabular-nums text-text-tertiary">
          {[order.createdAt && formatLongDate(order.createdAt), counterpart].filter(Boolean).join(' · ')}
        </p>
        {!isBuyer && order.shipDeadline && SELLER_TO_SHIP_STATUSES.includes(order.status) && (
          <ShipDeadline deadline={order.shipDeadline} className="mt-1 text-sm" />
        )}
        {escrowAmount > 0 && (
          <p className="mt-1 text-sm tabular-nums text-text-tertiary">
            {t('orders_ui_escrow_in_row', {
              defaultValue: '{{amount}} güvencede',
              amount: formatCurrency(escrowAmount, currency),
            })}
            , {escrowHint(order, t)}
          </p>
        )}
      </div>

      <div className="flex w-full items-center justify-between gap-4 sm:w-auto sm:shrink-0 sm:gap-6">
        <p
          className={`text-lg font-bold tabular-nums tracking-tight sm:text-xl ${isClosed ? 'text-text-tertiary' : 'text-text-primary'}`}
        >
          <span className="sr-only">{t('orders_ui_total', 'Toplam tutar')}: </span>
          {formatCurrency(total, currency)}
        </p>
        <div className="flex justify-end sm:w-48">
          {buttonProps ? (
            buttonProps.to ? (
              <Link to={buttonProps.to} className={`relative z-10 ${buttonClasses('soft')}`}>
                {buttonProps.label}
              </Link>
            ) : (
              <button type="button" onClick={buttonProps.onClick} className={`relative z-10 ${buttonClasses('soft')}`}>
                {buttonProps.label}
              </button>
            )
          ) : (
            <span className="inline-flex h-10 items-center gap-1 text-sm font-semibold text-text-primary" aria-hidden>
              {t('orders_ui_detail', 'Detaylar')}
              <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
            </span>
          )}
        </div>
      </div>
    </article>
  );
});
OrderRow.displayName = 'OrderRow';

export default OrderRow;
