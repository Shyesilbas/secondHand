import PageContainer from '@/common/components/layout/PageContainer';
import { useTranslation } from 'react-i18next';
import { useCallback, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronDown, ShoppingCart } from 'lucide-react';
import { useCart } from '../hooks/useCart.js';
import { useCheckout } from '../hooks/useCheckout.js';
import { useCheckoutReservation } from '../hooks/useCheckoutReservation.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import CheckoutProgressBar from '../components/checkout/CheckoutProgressBar.jsx';
import CheckoutStep from '../components/checkout/CheckoutStep.jsx';
import ReservationNotice from '../components/checkout/ReservationNotice.jsx';
import { useFeeSchedule } from '../../fees/hooks/useFeeSchedule.js';
import { countShippingOrders } from '../utils/shipping.js';
import CheckoutOrderSummary from '../components/checkout/CheckoutOrderSummary.jsx';
import { couponService } from '../services/couponService.js';
import { offerService } from '../../offer/services/offerService.js';
import { listingService } from '../../listing/services/listingService.js';
import { ROUTES } from '../../common/constants/routes.js';
import { CART_CHECKOUT_DEFAULTS, CART_CHECKOUT_STEPS } from '../cartConstants.js';
import { formatCurrency } from '../../common/formatters.js';
import { getCheckoutCurrency, getPricedTotal } from '../utils/pricedLines.js';
import Alert from '../../common/components/ui/Alert.jsx';
import Button from '../../common/components/ui/Button.jsx';
import EmptyState from '../../common/components/ui/EmptyState.jsx';
import Skeleton from '../../common/components/ui/Skeleton.jsx';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { SECOND_MS, MINUTE_MS } from '../../common/constants/time.js';

const CheckoutPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { cartItems, cartCount, resetCartState } = useCart();
  const offerId = useMemo(() => new URLSearchParams(location.search).get('offerId'), [location.search]);

  // Accept coupon code forwarded from ShoppingCartPage
  const initialCoupon = location.state?.couponCode || null;
  const [appliedCouponCode] = useState(initialCoupon);
  const [isOrderSummaryExpanded, setIsOrderSummaryExpanded] = useState(false);

  // The hold gates checkout: if the backend refuses it (e.g. stock ran out) the user must not continue.
  const reservation = useCheckoutReservation();

  const cartKey = useMemo(() => {
    const base = cartItems.map((i) => `${i.id}:${i.quantity}`).join('|');
    return `${base}|offer:${offerId || ''}`;
  }, [cartItems, offerId]);

  // Fetch offer context using useQuery
  const { data: offerContextQuery } = useQuery({
    queryKey: QUERY_KEYS.offers.checkoutContext(offerId),
    queryFn: async () => {
      const offer = await offerService.getById(offerId);
      const listing = offer?.listingId ? await listingService.getListingById(offer.listingId) : null;
      return { offer, listing: listing || null };
    },
    enabled: !!offerId,
    staleTime: 5 * MINUTE_MS,
  });

  const offerContext = offerContextQuery || null;

  const displayCartItems = useMemo(() => {
    if (!offerContext?.offer || !offerContext?.listing) {
      return cartItems;
    }
    const listingId = offerContext.offer.listingId;
    const filtered = cartItems.filter((ci) => ci?.listing?.id !== listingId);
    return [
      ...filtered,
      {
        id: `offer-${offerContext.offer.id}`,
        quantity: offerContext.offer.quantity,
        listing: offerContext.listing,
        isOffer: true,
        offerTotalPrice: offerContext.offer.totalPrice,
      },
    ];
  }, [cartItems, offerContext]);

  // Fetch pricing preview using useQuery
  const {
    data: pricingQueryData,
    isError: pricingFailed,
    refetch: refetchPricing,
  } = useQuery({
    queryKey: QUERY_KEYS.cart.checkoutPreview(cartKey, appliedCouponCode, offerId),
    queryFn: async () => {
      const requested =
        appliedCouponCode != null && String(appliedCouponCode).trim() !== ''
          ? String(appliedCouponCode).trim().toUpperCase()
          : null;
      try {
        const data = await couponService.preview(requested, offerId);
        return { data, success: true };
      } catch (e) {
        if (requested) {
          const fallbackData = await couponService.preview(null, offerId);
          return { data: fallbackData, success: false, error: e };
        }
        throw e;
      }
    },
    retry: false,
    staleTime: 10 * SECOND_MS,
  });

  const pricing = pricingQueryData?.data || null;
  // The preview drops a coupon that no longer applies; checkout rejects it, so say so before the buyer pays.
  const requestedCoupon =
    appliedCouponCode != null && String(appliedCouponCode).trim() !== ''
      ? String(appliedCouponCode).trim().toUpperCase()
      : null;
  const couponDropped = pricingQueryData?.success === true && requestedCoupon != null && !pricing?.couponCode;
  const couponError =
    pricingQueryData?.success === false
      ? getErrorMessage(
          pricingQueryData.error,
          t('checkout_coupon_not_applied', 'Kupon uygulanamadı; fiyatlar kuponsuz gösteriliyor.'),
        )
      : couponDropped
        ? t(
            'checkout_coupon_no_longer_applies',
            'Kuponunuz artık geçerli değil. Devam etmek için sepete dönüp kuponu kaldırın.',
          )
        : null;

  // Payable total from the backend preview only; null until it loads, and payment stays disabled meanwhile.
  const calculateGoodsTotal = useCallback(() => getPricedTotal(pricing), [pricing]);

  const effectiveCartCount = offerId ? Math.max(cartCount, 1) : cartCount;
  // Cargo fee is charged once per seller order; orders are split by seller at checkout.
  const { schedule: feeSchedule } = useFeeSchedule();
  // A seller order at or above the free-shipping threshold ships free: the seller carries the fee.
  const sellerOrderCount = useMemo(
    () =>
      countShippingOrders(
        pricing,
        feeSchedule?.freeShippingThreshold,
        new Set(displayCartItems.map((item) => item.listing?.sellerId).filter(Boolean)).size,
      ).paid,
    [pricing, feeSchedule, displayCartItems],
  );
  const checkout = useCheckout(effectiveCartCount, calculateGoodsTotal, resetCartState, appliedCouponCode, offerId, {
    feePerOrder: feeSchedule?.shippingFee,
    orderCount: sellerOrderCount,
  });
  const calculateTotal = checkout.calculateTotal;
  const [currentStep, setCurrentStep] = useState(CART_CHECKOUT_DEFAULTS.INITIAL_STEP);

  const steps = CART_CHECKOUT_STEPS;

  const handleStepChange = (step) => {
    setCurrentStep(step);
  };
  const currency = getCheckoutCurrency(displayCartItems);

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    } else {
      navigate(ROUTES.SHOPPING_CART);
    }
  };

  const handleNext = () => {
    if (currentStep < steps.length) {
      setCurrentStep(currentStep + 1);
    }
  };

  /* ── Empty cart state ────────────────────────────────────── */

  if (!offerId && cartCount === 0) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-4">
        <EmptyState
          icon={ShoppingCart}
          title={t('empty_cart_title', 'Sepetiniz boş')}
          titleAs="h1"
          description={t('empty_cart_description', 'Beğendiğiniz ürünleri sepete ekleyerek başlayabilirsiniz.')}
          primaryAction={{
            label: t('browse_listings', 'İlanlara Gözat'),
            onClick: () => navigate(ROUTES.LISTINGS),
          }}
          className="w-full max-w-md"
        />
      </div>
    );
  }

  /* ── Main checkout experience ────────────────────────────── */

  const summary = (
    <CheckoutOrderSummary
      cartItems={displayCartItems}
      pricing={pricing}
      shippingFee={checkout.shippingFee}
      deliveryMethod={checkout.deliveryMethod}
      freeShippingThreshold={feeSchedule?.freeShippingThreshold}
    />
  );

  return (
    <div className="text-text-primary">
      {/* The site header is hidden here (MainLayout), so this bar is the only way back besides the steps. */}
      <header className="z-10 border-b border-border-light bg-background-page md:sticky md:top-0">
        <PageContainer className="flex flex-wrap items-center gap-x-6 gap-y-3 py-3 md:min-h-20">
          <Link
            to={ROUTES.SHOPPING_CART}
            aria-label={t('back_to_cart', 'Sepete dön')}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full text-sm font-semibold text-text-primary hover:text-text-link focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={1.5} aria-hidden />
            {t('cart', 'Sepet')}
          </Link>
          <div className="min-w-0 flex-1">
            <CheckoutProgressBar currentStep={currentStep} steps={steps} onStepChange={handleStepChange} />
          </div>
          {reservation.secondsLeft > 0 && (
            <div className="basis-full xl:basis-auto">
              <ReservationNotice secondsLeft={reservation.secondsLeft} />
            </div>
          )}
        </PageContainer>
      </header>

      {/* Mobile: collapsible summary with the total always visible */}
      <div className="border-b border-border-light px-4 py-3 sm:px-6 lg:hidden">
        <button
          type="button"
          onClick={() => setIsOrderSummaryExpanded(!isOrderSummaryExpanded)}
          aria-expanded={isOrderSummaryExpanded}
          className="flex min-h-10 w-full items-center justify-between rounded text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          <span className="flex items-center gap-1.5 text-text-secondary">
            {isOrderSummaryExpanded
              ? t('hide_order_summary', 'Sipariş Özetini Gizle')
              : t('show_order_summary', 'Sipariş Özetini Göster')}
            <ChevronDown
              className={`h-4 w-4 text-text-tertiary transition-transform duration-150 ${isOrderSummaryExpanded ? 'rotate-180' : ''}`}
              strokeWidth={1.5}
              aria-hidden
            />
          </span>
          {calculateTotal() != null ? (
            <span className="text-lg font-bold tabular-nums tracking-tight text-text-price">
              {formatCurrency(calculateTotal(), currency)}
            </span>
          ) : (
            <Skeleton className="h-5 w-20" />
          )}
        </button>
        {isOrderSummaryExpanded && <div className="mt-3">{summary}</div>}
      </div>

      <PageContainer className="pb-16 pt-8 lg:pt-11">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start lg:gap-14">
          <div className="min-w-0 lg:col-span-7">
            {reservation.error ? (
              <Alert
                type="error"
                message={reservation.error}
                action={
                  <div className="flex gap-2">
                    <Button variant="secondary" size="sm" onClick={() => navigate(ROUTES.SHOPPING_CART)}>
                      {t('back_to_cart', 'Sepete dön')}
                    </Button>
                    <Button size="sm" onClick={reservation.reserve}>
                      {t('try_again', 'Tekrar Dene')}
                    </Button>
                  </div>
                }
              />
            ) : (
              <div className="space-y-6">
                {reservation.secondsLeft === 0 && (
                  <Alert
                    type="warning"
                    message={t(
                      'checkout_reservation_ended',
                      'Ayırma süresi doldu; ürünler artık senin için ayrılı değil. Ödemeden önce yeniden ayır.',
                    )}
                    action={
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={reservation.reserve}
                        disabled={reservation.isReserving}
                      >
                        {t('checkout_reserve_again', 'Yeniden ayır')}
                      </Button>
                    }
                  />
                )}
                {pricingFailed && (
                  <Alert
                    type="warning"
                    message={t(
                      'checkout_pricing_preview_failed',
                      'Fiyat bilgisi yüklenemedi. Gösterilen toplam yaklaşık bir değerdir.',
                    )}
                    action={
                      <Button variant="secondary" size="sm" onClick={() => refetchPricing()}>
                        {t('try_again', 'Tekrar Dene')}
                      </Button>
                    }
                  />
                )}
                {couponError && <Alert type="warning" message={couponError} />}
                <CheckoutStep
                  step={currentStep}
                  checkout={checkout}
                  cartItems={displayCartItems}
                  calculateTotal={calculateTotal}
                  onBack={handleBack}
                  onNext={handleNext}
                  onGoToStep={handleStepChange}
                />
              </div>
            )}
          </div>

          <div className="hidden min-w-0 lg:col-span-5 lg:block">{summary}</div>
        </div>
      </PageContainer>
    </div>
  );
};

export default CheckoutPage;
