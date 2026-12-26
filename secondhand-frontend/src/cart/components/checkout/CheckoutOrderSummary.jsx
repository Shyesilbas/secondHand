import { useTranslation } from 'react-i18next';
import { memo } from 'react';
import { Package, ShieldCheck } from 'lucide-react';
import { formatCurrency } from '../../../common/formatters.js';
import { fitCloudinaryUrl } from '../../../common/utils/imageOptimizer.js';
import Skeleton from '../../../common/components/ui/Skeleton.jsx';
import { getCheckoutCurrency, indexPricedLines } from '../../utils/pricedLines.js';

// Line and total amounts come only from the backend pricing preview; skeletons show while it loads.
const CheckoutOrderSummary = ({
  cartItems = [],
  pricing,
  shippingFee = 0,
  deliveryMethod,
  freeShippingThreshold = null,
}) => {
  const { t } = useTranslation();
  const currency = getCheckoutCurrency(cartItems);
  const pricedLines = indexPricedLines(pricing);
  const hasDiscount = Number(pricing?.discountTotal) > 0;
  const amount = (value, cur = currency, skeletonClass = 'h-4 w-16') =>
    pricing ? formatCurrency(value, cur) : <Skeleton className={skeletonClass} />;

  const row = 'flex items-baseline justify-between gap-4';

  return (
    <aside className="lg:sticky lg:top-24">
      <section
        className="rounded-lg border border-border-light bg-background-primary p-6 sm:p-8"
        aria-label={t('order_summary', 'Sipariş özeti')}
      >
        <h2 className="text-xl font-semibold tracking-tight text-text-primary">
          {t('order_summary', 'Sipariş özeti')}
        </h2>

        <ul className="mt-5 max-h-96 space-y-4 overflow-y-auto">
          {cartItems.map((item) => {
            const listing = item.listing || {};
            const line = pricedLines.get(listing.id);
            const quantity = line?.quantity ?? item.quantity;
            const lineCurrency = listing.currency || currency;
            const seller =
              [listing.sellerName, listing.sellerSurname].filter(Boolean).join(' ') || listing.sellerUsername;
            return (
              <li key={item.id} className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-secondary-200">
                  {listing.imageUrl ? (
                    <img
                      src={fitCloudinaryUrl(listing.imageUrl, { width: 160, height: 160 })}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <Package className="h-5 w-5 text-text-muted" strokeWidth={1.5} aria-hidden />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-semibold text-text-primary">{listing.title}</p>
                  <p className="truncate text-sm tabular-nums text-text-secondary">
                    {[
                      item.isOffer ? t('offer', 'Teklif') : null,
                      quantity > 1 && line
                        ? `${quantity} × ${formatCurrency(line.campaignUnitPrice, lineCurrency)}`
                        : null,
                      seller,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-bold tabular-nums text-text-primary">
                  {line ? formatCurrency(line.lineSubtotal, lineCurrency) : <Skeleton className="h-4 w-16" />}
                </span>
              </li>
            );
          })}
        </ul>

        <dl className="mt-6 space-y-2.5 border-t border-border pt-5 text-sm text-text-secondary">
          <div className={row}>
            <dt>{t('subtotal', 'Ara toplam')}</dt>
            <dd className="font-medium tabular-nums text-text-primary">{amount(pricing?.originalSubtotal)}</dd>
          </div>
          {hasDiscount && (
            <div className={row}>
              <dt>{t('discount', '% İndirim')}</dt>
              <dd className="font-medium tabular-nums text-text-primary">
                −{formatCurrency(pricing.discountTotal, currency)}
              </dd>
            </div>
          )}
          <div className={row}>
            <dt>{t('shipping', 'Kargo')}</dt>
            <dd className="font-medium tabular-nums text-text-primary">
              {deliveryMethod === 'SAFE_MEETUP' || !(shippingFee > 0)
                ? t('free', 'Ücretsiz')
                : formatCurrency(shippingFee, currency)}
            </dd>
          </div>
          <div className={`${row} flex-wrap pt-2`}>
            <dt className="text-base font-bold text-text-primary">{t('order_total', 'Sipariş toplamı')}</dt>
            <dd className="text-2xl font-bold tabular-nums tracking-tight text-text-price">
              {pricing ? (
                formatCurrency(Number(pricing.total) + (Number(shippingFee) || 0), currency)
              ) : (
                <Skeleton className="h-8 w-32" />
              )}
            </dd>
          </div>
        </dl>
        {deliveryMethod !== 'SAFE_MEETUP' && Number(freeShippingThreshold) > 0 ? (
          <p className="mt-3 text-sm text-text-secondary">
            {t('checkout_free_shipping_hint', 'Bir satıcıdan {{amount}} ve üzeri alışverişte kargo ücretsiz.', {
              amount: formatCurrency(freeShippingThreshold, currency),
            })}
          </p>
        ) : null}
      </section>

      <p className="flex items-start gap-3 px-2 pt-5 text-sm text-text-secondary">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent-teal" strokeWidth={1.5} aria-hidden />
        <span>{t('escrow_short_note', 'Ödemen, ürünü teslim alıp onaylayana kadar güvencede tutulur.')}</span>
      </p>
    </aside>
  );
};

export default memo(CheckoutOrderSummary);
