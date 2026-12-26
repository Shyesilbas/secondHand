import { useTranslation } from 'react-i18next';
import { ImageOff } from 'lucide-react';
import { useRestrictionFlags } from '../../complaint/hooks/useComplaints.js';
import { formatCurrency, formatDateTime } from '../../common/formatters.js';
import { OFFER_DEFAULTS, OFFER_STATUSES, OFFER_TABS } from '../offerConstants.js';
import { OFFER_STATUS_PRESENTATION, offerCounterpart } from '../utils/offerPresentation.js';
import Badge from '../../common/components/ui/Badge.jsx';
import Button from '../../common/components/ui/Button.jsx';
import { HOUR_MS, DAY_MS } from '../../common/constants/time.js';
import { fitCloudinaryUrl } from '../../common/utils/imageOptimizer.js';

const CLOSED_STATUSES = [OFFER_STATUSES.REJECTED, OFFER_STATUSES.EXPIRED];
const timeLeft = (t, iso) => {
  if (!iso) return null;
  const diff = new Date(iso).getTime() - Date.now();
  if (diff <= 0) return null;
  const hours = Math.floor(diff / HOUR_MS);
  if (hours < 48) return t('offer_hours_left', { count: Math.max(1, hours) });
  return t('offer_days_left', { count: Math.ceil(diff / DAY_MS) });
};

/** One offer row: photo, listing and counterpart, status, total and the action this side can take. */
const OfferTrackingCard = ({
  offer: o,
  activeTab,
  currency,
  busy = false,
  onAccept,
  onReject,
  onCounter,
  onCheckout,
  onOpenListing,
}) => {
  const { t } = useTranslation();
  const { canMakeOffers, canCheckout: canCheckoutNow } = useRestrictionFlags();
  const isMade = activeTab === OFFER_TABS.MADE;
  const isPending = o.status === OFFER_STATUSES.PENDING;
  const isClosed = CLOSED_STATUSES.includes(o.status);
  const canActAsSeller = !isMade && isPending;
  const canCheckout = isMade && o.status === OFFER_STATUSES.ACCEPTED;
  const presentation = OFFER_STATUS_PRESENTATION[o.status] || OFFER_STATUS_PRESENTATION[OFFER_STATUSES.PENDING];
  const remaining = isPending || canCheckout ? timeLeft(t, o.expiresAt) : null;
  const title = o.listingTitle || OFFER_DEFAULTS.FALLBACK_LISTING_TITLE;
  const meta = [
    `${t(isMade ? 'seller' : 'buyer')}: ${offerCounterpart(o, activeTab) || '—'}`,
    o.createdAt ? formatDateTime(o.createdAt) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  let hint = null;
  if (isMade && isPending) hint = t('offer_waiting_seller', 'Satıcının yanıtı bekleniyor');
  else if (canActAsSeller) hint = t('offer_waiting_you', 'Yanıtını bekliyor');
  else if (canCheckout) hint = t('offer_ready_to_checkout', 'Kabul edildi, ödemeye geçebilirsin');

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-4 py-5 sm:gap-x-6 lg:flex-nowrap">
      <button
        type="button"
        onClick={() => o.listingId && onOpenListing?.(o.listingId)}
        disabled={!o.listingId}
        aria-label={title}
        className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-secondary-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus disabled:cursor-default sm:h-24 sm:w-24"
      >
        {o.listingImageUrl ? (
          <img
            src={fitCloudinaryUrl(o.listingImageUrl, { width: 240, height: 240 })}
            alt=""
            loading="lazy"
            className="h-full w-full object-contain"
          />
        ) : (
          <ImageOff className="h-6 w-6 text-text-tertiary" strokeWidth={1.5} aria-hidden />
        )}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Badge variant={presentation.variant}>{t(presentation.labelKey)}</Badge>
          {remaining && (
            <span className="text-sm font-semibold tabular-nums text-status-warning-text">{remaining}</span>
          )}
        </div>
        <h3 className="mt-2 text-base font-semibold text-text-primary sm:text-lg">
          {o.listingId ? (
            <button
              type="button"
              onClick={() => onOpenListing(o.listingId)}
              className="line-clamp-2 rounded-sm text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              {title}
            </button>
          ) : (
            title
          )}
        </h3>
        <p className="mt-0.5 text-sm tabular-nums text-text-tertiary">{meta}</p>
        {hint && <p className="mt-1 text-sm text-text-secondary">{hint}</p>}
      </div>

      <div className="flex w-full flex-wrap items-center justify-between gap-x-6 gap-y-3 lg:w-auto lg:shrink-0 lg:justify-end">
        <div className="lg:text-right">
          <p
            className={`text-lg font-bold tabular-nums tracking-tight sm:text-xl ${isClosed ? 'text-text-tertiary' : 'text-text-price'}`}
          >
            {formatCurrency(o.totalPrice, currency)}
          </p>
          <p className="text-sm tabular-nums text-text-tertiary">
            {t('offer_list_price', {
              defaultValue: 'İlan fiyatı {{price}}',
              price: formatCurrency(o.listingUnitPrice, currency),
            })}
            {o.quantity > 1 && ` × ${o.quantity}`}
          </p>
        </div>
        {(canActAsSeller || canCheckout) && (
          <div className="flex flex-wrap items-center gap-2">
            {canCheckout && (
              <Button onClick={() => onCheckout(o.id)} disabled={!canCheckoutNow}>
                {t('kupon_odemeye_git', 'Ödemeye git')}
              </Button>
            )}
            {canActAsSeller && (
              <>
                <Button onClick={() => onAccept(o.id)} disabled={busy}>
                  {t('accept')}
                </Button>
                <Button variant="soft" onClick={() => onCounter(o)} disabled={busy || !canMakeOffers}>
                  {t('counter')}
                </Button>
                <Button variant="ghost" onClick={() => onReject(o.id)} disabled={busy}>
                  {t('reject')}
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    </li>
  );
};

export default OfferTrackingCard;
