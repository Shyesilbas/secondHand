import PageContainer from '@/common/components/layout/PageContainer';
import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronDown, ShoppingCart } from 'lucide-react';
import { useCart } from '../hooks/useCart.js';
import { useCheckout } from '../hooks/useCheckout.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import CheckoutProgressBar from '../components/checkout/CheckoutProgressBar.jsx';
import CheckoutStep from '../components/checkout/CheckoutStep.jsx';
import { useFeeSchedule } from '../../fees/hooks/useFeeSchedule.js';
import { countShippingOrders } from '../utils/shipping.js';
import CheckoutOrderSummary from '../components/checkout/CheckoutOrderSummary.jsx';
import { couponService } from '../services/couponService.js';
import { offerService } from '../../offer/services/offerService.js';
import { listingService } from '../../listing/services/listingService.js';
import { ROUTES } from '../../common/constants/routes.js';
import { CART_CHECKOUT_DEFAULTS, CART_CHECKOUT_STEPS } from '../cartConstants.js';
import { orderService } from '../../order/services/orderService.js';
import { formatCurrency } from '../../common/formatters.js';
import { getCheckoutCurrency, getPricedTotal } from '../utils/pricedLines.js';
import logger from '../../common/utils/logger.js';
import Alert from '../../common/components/ui/Alert.jsx';
import Button from '../../common/components/ui/Button.jsx';
import EmptyState from '../../common/components/ui/EmptyState.jsx';
import Skeleton from '../../common/components/ui/Skeleton.jsx';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { SECOND_MS, MINUTE_MS } from '../../common/constants/time.js';
import { STORAGE_KEYS } from '../../common/constants/storageKeys.js';

const TIMER_WARNING_SECONDS = 180;

const CheckoutPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    cartItems,
    cartCount,
    resetCartState
  } = useCart();
  const offerId = useMemo(() => new URLSearchParams(location.search).get('offerId'), [location.search]);
  
  // Accept coupon code forwarded from ShoppingCartPage
  const initialCoupon = location.state?.couponCode || null;
  const [appliedCouponCode] = useState(initialCoupon);
  const [isOrderSummaryExpanded, setIsOrderSummaryExpanded] = useState(false);

  // Seconds left on the stock reservation; null until the backend (or this tab's earlier visit) has given an expiry.
  const [timeLeft, setTimeLeft] = useState(() => {
    try {
      const savedExpiry = sessionStorage.getItem(STORAGE_KEYS.CHECKOUT_EXPIRY);
      if (savedExpiry) {
        const remaining = Math.max(0, Math.floor((parseInt(savedExpiry, 10) - Date.now()) / 1000));
        if (remaining > 0) return remaining;
      }
    } catch (err) {
      logger.debug('SessionStorage read skipped', err);
    }
    return null;
  });

  // The reservation gates checkout: if the backend refuses it (e.g. stock ran out) the user must not continue.
  const [reservationError, setReservationError] = useState(null);
  const reserveStock = useCallback(() => {
    setReservationError(null);
    orderService.initiateCheckoutReservation().then(res => {
      const remaining = res?.data?.remainingTtlSeconds ?? res?.remainingTtlSeconds;
      if (typeof remaining === 'number' && remaining > 0) {
        setTimeLeft(remaining);
        try {
          sessionStorage.setItem(STORAGE_KEYS.CHECKOUT_EXPIRY, String(Date.now() + remaining * 1000));
        } catch (err) {
          logger.debug('SessionStorage write skipped', err);
        }
      }
    }).catch(err => {
      logger.warn('Could not initiate stock reservation:', err);
      setReservationError(getErrorMessage(err, t('checkout_reservation_failed', 'Sepetinizdeki ürünler rezerve edilemedi. Bazı ürünlerin stoğu tükenmiş olabilir.')));
    });
  }, [t]);

  useEffect(() => {
    reserveStock();
  }, [reserveStock]);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev === null) return null;
        if (prev <= 1) {
          try {
            sessionStorage.removeItem(STORAGE_KEYS.CHECKOUT_EXPIRY);
          } catch (err) {
            logger.debug('SessionStorage remove skipped', err);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTimer = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const cartKey = useMemo(() => {
    const base = cartItems.map(i => `${i.id}:${i.quantity}`).join('|');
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
    const filtered = cartItems.filter(ci => ci?.listing?.id !== listingId);
    return [...filtered, {
      id: `offer-${offerContext.offer.id}`,
      quantity: offerContext.offer.quantity,
      listing: offerContext.listing,
      isOffer: true,
      offerTotalPrice: offerContext.offer.totalPrice
    }];
  }, [cartItems, offerContext]);

  // Fetch pricing preview using useQuery
  const { data: pricingQueryData, isError: pricingFailed, refetch: refetchPricing } = useQuery({
    queryKey: QUERY_KEYS.cart.checkoutPreview(cartKey, appliedCouponCode, offerId),
    queryFn: async () => {
      const requested = appliedCouponCode != null && String(appliedCouponCode).trim() !== '' ? String(appliedCouponCode).trim().toUpperCase() : null;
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
  const requestedCoupon = appliedCouponCode != null && String(appliedCouponCode).trim() !== '' ? String(appliedCouponCode).trim().toUpperCase() : null;
  const couponDropped = pricingQueryData?.success === true && requestedCoupon != null && !pricing?.couponCode;
  const couponError = pricingQueryData?.success === false
    ? getErrorMessage(pricingQueryData.error, t('checkout_coupon_not_applied', 'Kupon uygulanamadı; fiyatlar kuponsuz gösteriliyor.'))
    : couponDropped ? t('checkout_coupon_no_longer_applies', 'Kuponunuz artık geçerli değil. Devam etmek için sepete dönüp kuponu kaldırın.') : null;

  // Payable total from the backend preview only; null until it loads, and payment stays disabled meanwhile.
  const calculateGoodsTotal = useCallback(() => getPricedTotal(pricing), [pricing]);

  const effectiveCartCount = offerId ? Math.max(cartCount, 1) : cartCount;
  // Cargo fee is charged once per seller order; orders are split by seller at checkout.
  const { schedule: feeSchedule } = useFeeSchedule();
  // A seller order at or above the free-shipping threshold ships free: the seller carries the fee.
  const sellerOrderCount = useMemo(
    () => countShippingOrders(
      pricing,
      feeSchedule?.freeShippingThreshold,
      new Set(displayCartItems.map((item) => item.listing?.sellerId).filter(Boolean)).size,
    ).paid,
    [pricing, feeSchedule, displayCartItems]
  );
  const checkout = useCheckout(effectiveCartCount, calculateGoodsTotal, resetCartState, appliedCouponCode, offerId,
    { feePerOrder: feeSchedule?.shippingFee, orderCount: sellerOrderCount });
  const calculateTotal = checkout.calculateTotal;
  const [currentStep, setCurrentStep] = useState(CART_CHECKOUT_DEFAULTS.INITIAL_STEP);

  const steps = CART_CHECKOUT_STEPS;

  const handleStepChange = step => {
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
          className="w-full max-w-md shadow-sm"
        />
      </div>
    );
  }

  /* ── Main checkout experience ────────────────────────────── */

  const reservationExpired = timeLeft !== null && timeLeft <= 0;
  const summary = (
    <CheckoutOrderSummary cartItems={displayCartItems} pricing={pricing} shippingFee={checkout.shippingFee} deliveryMethod={checkout.deliveryMethod} freeShippingThreshold={feeSchedule?.freeShippingThreshold} />
  );

  return (
    <div className="text-text-primary">
      <header className="z-10 bg-background-primary shadow-sm md:sticky md:top-16">
        <PageContainer className="py-3">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate(ROUTES.SHOPPING_CART)}
              aria-label={t('back_to_cart', 'Sepete dön')}
              className="shrink-0 !px-2"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              <span className="hidden sm:inline">{t('cart', 'Sepet')}</span>
            </Button>

            <div className="min-w-0 flex-1">
              <CheckoutProgressBar currentStep={currentStep} steps={steps} onStepChange={handleStepChange} />
            </div>

            <p
              className={`shrink-0 text-sm tabular-nums font-medium ${
                reservationExpired
                  ? 'text-status-error-text'
                  : timeLeft !== null && timeLeft < TIMER_WARNING_SECONDS
                  ? 'text-status-warning-text'
                  : 'text-text-secondary'
              }`}
              title={t('cart_items_reserved_for_you', 'Sepetindeki ürünler senin için geçici olarak ayrıldı.')}
            >
              <span className="sr-only">{t('checkout_reservation', 'Ürünler ayrıldı, kalan süre')}</span>
              {timeLeft === null ? '--:--' : formatTimer(timeLeft)}
            </p>
          </div>
        </PageContainer>
      </header>

      {/* Mobile: collapsible summary with the total always visible */}
      <div className="bg-background-primary px-4 py-3 shadow-sm lg:hidden">
        <button
          type="button"
          onClick={() => setIsOrderSummaryExpanded(!isOrderSummaryExpanded)}
          aria-expanded={isOrderSummaryExpanded}
          className="flex w-full items-center justify-between text-sm"
        >
          <span className="flex items-center gap-1.5 text-text-secondary">
            {isOrderSummaryExpanded ? t('hide_order_summary', 'Sipariş Özetini Gizle') : t('show_order_summary', 'Sipariş Özetini Göster')}
            <ChevronDown className={`h-4 w-4 text-text-tertiary transition-transform duration-150 ${isOrderSummaryExpanded ? 'rotate-180' : ''}`} strokeWidth={1.5} aria-hidden />
          </span>
          {calculateTotal() != null
            ? <span className="font-semibold tabular-nums text-text-price">{formatCurrency(calculateTotal(), currency)}</span>
            : <Skeleton className="h-5 w-20" />}
        </button>
        {isOrderSummaryExpanded && <div className="mt-3">{summary}</div>}
      </div>

      <PageContainer className="py-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
          <div className="lg:col-span-8">
            {reservationError ? (
              <Alert
                type="error"
                message={reservationError}
                action={
                  <div className="flex gap-2">
                    <Button variant="secondary" size="sm" onClick={() => navigate(ROUTES.SHOPPING_CART)}>{t('back_to_cart', 'Sepete dön')}</Button>
                    <Button size="sm" onClick={reserveStock}>{t('try_again', 'Tekrar Dene')}</Button>
                  </div>
                }
              />
            ) : (
              <div className="space-y-4">
                {pricingFailed && (
                  <Alert type="warning" message={t('checkout_pricing_preview_failed', 'Fiyat bilgisi yüklenemedi. Gösterilen toplam yaklaşık bir değerdir.')} action={<Button variant="secondary" size="sm" onClick={() => refetchPricing()}>{t('try_again', 'Tekrar Dene')}</Button>} />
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

          <div className="hidden lg:col-span-4 lg:block">{summary}</div>
        </div>
      </PageContainer>
    </div>
  );
};

export default CheckoutPage;