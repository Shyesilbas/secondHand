import { useTranslation } from 'react-i18next';
import { memo, useId, useState } from 'react';
import { formatCurrency } from '../../common/formatters.js';
import { Check, Crown, Loader2, ShieldCheck } from 'lucide-react';
import { FieldError } from '../../common/components/forms/FormPrimitives.jsx';
import { Button } from '../../common/components/ui/index.js';
import { inputError, inputNormal } from '../../common/components/forms/inputStyles.js';
import Skeleton from '../../common/components/ui/Skeleton.jsx';
import { getCheckoutCurrency } from '../utils/pricedLines.js';
import { useFeeSchedule } from '../../fees/hooks/useFeeSchedule.js';
import { countShippingOrders } from '../utils/shipping.js';

const LINK =
  'shrink-0 rounded-sm text-sm font-semibold text-text-link transition-colors duration-150 hover:text-text-linkHover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus';

const OrderSummary = ({
  cartItems,
  onCheckout,
  pricing,
  disabled = false,
  couponInput = '',
  setCouponInput = () => {},
  appliedCouponCode = null,
  couponError = null,
  isPreviewLoading = false,
  isRepricing = false,
  onApplyCoupon = () => {},
  onRemoveCoupon = () => {},
  onOpenCouponsModal = () => {},
  isPremium = false,
  onOpenPremiumModal = null,
}) => {
  const { t } = useTranslation();
  const couponInputId = useId();
  const couponErrorId = useId();
  // A rejected code reopens the field, so its message is always next to the input.
  const [couponRequested, setIsCouponOpen] = useState(false);
  const isCouponOpen = couponRequested || Boolean(couponError);

  // Every amount comes from the backend pricing preview; while it loads the amounts show skeletons.
  const currency = getCheckoutCurrency(cartItems);
  const hasCampaign = Number(pricing?.campaignDiscount) > 0;
  const hasCoupon = Number(pricing?.couponDiscount) > 0;
  // Cargo estimate per seller order; safe meetup (chosen at checkout) has no shipping fee.
  const { schedule: feeSchedule } = useFeeSchedule();
  const shippingOrders = countShippingOrders(pricing, feeSchedule?.freeShippingThreshold);
  const shippingEstimate = (Number(feeSchedule?.shippingFee) || 0) * shippingOrders.paid;
  const amount = (value, skeletonClass = 'h-4 w-16') =>
    pricing ? formatCurrency(value, currency) : <Skeleton className={skeletonClass} />;

  const handleCouponSubmit = (e) => {
    e.preventDefault();
    if (!isPreviewLoading && couponInput.trim()) {
      onApplyCoupon();
    }
  };

  const row = 'flex items-baseline justify-between gap-4';

  return (
    <aside className="lg:sticky lg:top-24">
      <section
        className="space-y-6 rounded-lg border border-border-light bg-background-primary p-6 sm:p-8"
        aria-label={t('order_summary', 'Sipariş özeti')}
      >
        <div className={`transition-opacity duration-150 ${isRepricing ? 'opacity-50' : ''}`} aria-busy={isRepricing}>
          <p className="text-sm font-semibold text-text-secondary">
            {t('order_total', 'Sipariş toplamı')} ({t('vat_included', 'KDV dahil')})
          </p>
          <div className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-text-price">
            {amount(pricing?.total, 'h-12 w-48')}
          </div>
        </div>

        <dl
          className={`space-y-2.5 text-sm text-text-secondary transition-opacity duration-150 ${isRepricing ? 'opacity-50' : ''}`}
        >
          <div className={row}>
            <dt>{t('subtotal', 'Ara toplam')}</dt>
            <dd className="font-medium tabular-nums text-text-primary">{amount(pricing?.originalSubtotal)}</dd>
          </div>
          {hasCampaign && (
            <div className={row}>
              <dt>{t('campaign', 'Kampanya')}</dt>
              <dd className="font-medium tabular-nums text-text-primary">−{amount(pricing?.campaignDiscount)}</dd>
            </div>
          )}
          {hasCoupon && (
            <div className={row}>
              <dt>{t('coupon', 'Kupon')}</dt>
              <dd className="font-medium tabular-nums text-text-primary">−{amount(pricing?.couponDiscount)}</dd>
            </div>
          )}
          <div className={row}>
            <dt>{t('shipping', 'Kargo')}</dt>
            <dd className="text-right font-medium tabular-nums text-text-primary">
              {!pricing || !feeSchedule ? (
                <Skeleton className="h-4 w-16" />
              ) : shippingEstimate > 0 ? (
                formatCurrency(shippingEstimate, currency)
              ) : (
                t('free', 'Ücretsiz')
              )}
            </dd>
          </div>
        </dl>

        <Button size="xl" onClick={onCheckout} disabled={disabled} className="w-full">
          {t('proceed_to_checkout', 'Alışverişi Tamamla')}
        </Button>

        {appliedCouponCode ? (
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex min-w-0 items-center gap-1.5 text-sm font-semibold text-text-primary">
              {isPreviewLoading ? (
                <Loader2
                  className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none"
                  strokeWidth={1.5}
                  aria-hidden
                />
              ) : (
                <Check className="h-4 w-4 shrink-0 text-accent-teal" strokeWidth={1.5} aria-hidden />
              )}
              <span className="truncate">
                {t('coupon', 'Kupon')}: {appliedCouponCode}
              </span>
            </span>
            <button type="button" onClick={onRemoveCoupon} className={LINK}>
              {t('remove', 'Kaldır')}
            </button>
          </div>
        ) : isCouponOpen ? (
          <form onSubmit={handleCouponSubmit} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={couponInputId} className="text-sm font-semibold text-text-primary">
                {t('coupon', 'Kupon')}
              </label>
              <button type="button" onClick={onOpenCouponsModal} className={LINK}>
                {t('active_coupons_show', 'Kuponları göster')}
              </button>
            </div>
            <div className="flex items-stretch gap-2">
              <input
                id={couponInputId}
                autoFocus
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder={t('enter_code', 'Kodu girin')}
                aria-invalid={Boolean(couponError)}
                aria-describedby={couponError ? couponErrorId : undefined}
                className={`${couponError ? inputError : inputNormal} h-10 min-w-0 flex-1`}
              />
              <Button
                type="submit"
                variant="secondary"
                disabled={isPreviewLoading || !couponInput.trim()}
                className="shrink-0"
              >
                {t('apply', 'Uygula')}
              </Button>
            </div>
            <FieldError id={couponErrorId} error={couponError} />
          </form>
        ) : (
          <button type="button" onClick={() => setIsCouponOpen(true)} className={`${LINK} mx-auto block`}>
            {t('add_coupon_code', 'Kupon kodu ekle')}
          </button>
        )}
      </section>

      <div className="space-y-3 px-2 pt-5 text-sm text-text-secondary">
        <p className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent-teal" strokeWidth={1.5} aria-hidden />
          <span>{t('escrow_short_note', 'Ödemen, ürünü teslim alıp onaylayana kadar güvencede tutulur.')}</span>
        </p>
        {isPremium ? (
          <p className="flex items-start gap-3">
            <Crown className="mt-0.5 h-5 w-5 shrink-0 text-status-warning" strokeWidth={1.5} aria-hidden />
            <span>{t('order_processed_with_priority', 'Siparişiniz öncelikli olarak işlenecek.')}</span>
          </p>
        ) : onOpenPremiumModal ? (
          <p className="flex items-start gap-3">
            <Crown className="mt-0.5 h-5 w-5 shrink-0 text-text-tertiary" strokeWidth={1.5} aria-hidden />
            <span>
              {t('priority_shipping_question', 'Kargonuz öncelikli hazırlansın mı?')}{' '}
              <button type="button" onClick={onOpenPremiumModal} className={LINK}>
                Premium
              </button>
            </span>
          </p>
        ) : null}
      </div>
    </aside>
  );
};

export default memo(OrderSummary);
