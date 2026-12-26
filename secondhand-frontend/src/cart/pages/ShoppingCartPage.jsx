import PageContainer from '@/common/components/layout/PageContainer';
import { useTranslation } from 'react-i18next';
import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { usePlan } from '@/common/hooks/usePlan';
import ActiveCouponsModal from '../components/checkout/ActiveCouponsModal.jsx';
import PremiumUpgradeModal from '@/common/components/ui/PremiumUpgradeModal.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { useCart } from '../hooks/useCart.js';
import CartItemCard from '../components/CartItemCard.jsx';
import OrderSummary from '../components/OrderSummary.jsx';
import ClearCartModal from '../components/ClearCartModal.jsx';
import EmptyCartView from '../components/EmptyCartView.jsx';
import CartFavoritesSection from '../components/CartFavoritesSection.jsx';
import CartBundlesSection from '../components/CartBundlesSection.jsx';
import { Alert, Button, ErrorState, PageHeader } from '../../common/components/ui/index.js';
import { ROUTES } from '../../common/constants/routes.js';
import { couponService } from '../services/couponService.js';
import { getCheckoutCurrency, indexPricedLines } from '../utils/pricedLines.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { useFavorites } from '../../favorites/hooks/useFavorites.js';
import { getListingFavoriteCount } from '../../favorites/favorites.js';
import Skeleton from '../../common/components/ui/Skeleton.jsx';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { SECOND_MS, MINUTE_MS } from '../../common/constants/time.js';

const ShoppingCartPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const notification = useNotification();
  const { user, isAuthenticated } = useAuthState();
  const {
    cartItems,
    cartCount,
    isLoading,
    error: cartError,
    refetchItems,
    updateCartItem,
    removeFromCart,
    clearCart,
    isUpdatingCart,
    isRemovingFromCart,
    isClearingCart,
  } = useCart();

  const {
    favorites = [],
    isLoading: favoritesLoading,
    error: favoritesError,
    fetchFavorites,
  } = useFavorites(0, 8, {
    enabled: Boolean(isAuthenticated && !isLoading && !cartError),
  });

  const cartKey = useMemo(
    () => cartItems.map((i) => `${i?.listing?.id || i?.id}:${i.quantity}`).join('|'),
    [cartItems],
  );

  const { isPremium } = usePlan();
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState(null);
  const [couponError, setCouponError] = useState(null);
  const [isCouponsModalOpen, setIsCouponsModalOpen] = useState(false);
  const [isPremiumModalOpen, setIsPremiumModalOpen] = useState(false);
  const [showClearModal, setShowClearModal] = useState(false);

  // keepPreviousData: keeps last backend prices visible while new pricing loads
  const {
    data: pricingData,
    isFetching: isPreviewLoading,
    isPlaceholderData: isRepricing,
    isError: pricingFailed,
    refetch: refetchPricing,
  } = useQuery({
    queryKey: QUERY_KEYS.cart.pricing(cartKey, appliedCouponCode),
    queryFn: async () => {
      const requested =
        appliedCouponCode != null && String(appliedCouponCode).trim() !== ''
          ? String(appliedCouponCode).trim().toUpperCase()
          : null;
      let pricingRes;
      let couponSuccess = true;
      let couponErr = null;

      try {
        pricingRes = await couponService.preview(requested);
      } catch (e) {
        if (requested) {
          pricingRes = await couponService.preview(null);
          couponSuccess = false;
          couponErr = e;
        } else {
          throw e;
        }
      }

      return {
        pricing: pricingRes?.data || pricingRes,
        couponSuccess,
        couponError: couponErr,
      };
    },
    enabled: cartItems.length > 0,
    staleTime: 10 * SECOND_MS,
    gcTime: 5 * MINUTE_MS,
    placeholderData: keepPreviousData,
  });

  const pricing = pricingData?.pricing || null;
  const pricedLines = useMemo(() => indexPricedLines(pricing), [pricing]);
  const bundleCampaigns = useMemo(() => pricing?.bundleCampaigns || [], [pricing?.bundleCampaigns]);
  const unlockedBundles = useMemo(() => bundleCampaigns.filter((b) => b.unlocked), [bundleCampaigns]);
  const pendingBundles = useMemo(() => bundleCampaigns.filter((b) => !b.unlocked), [bundleCampaigns]);
  const currency = getCheckoutCurrency(cartItems);

  useEffect(() => {
    if (pricingData && !isRepricing) {
      if (pricingData.couponSuccess) {
        const echoed =
          pricing?.couponCode != null && String(pricing.couponCode).trim() !== ''
            ? String(pricing.couponCode).trim().toUpperCase()
            : null;
        if (!appliedCouponCode) {
          setCouponError(null);
        } else if (echoed && echoed === appliedCouponCode) {
          setCouponError(null);
        } else {
          setAppliedCouponCode(null);
          setCouponError(t('cart_msg_coupon_apply_failed', 'Kupon uygulanamadı'));
        }
      } else {
        const e = pricingData.couponError;
        const message = getErrorMessage(e, t('cart_msg_coupon_apply_failed', 'Kupon uygulanamadı'));
        setCouponError(message);
        setAppliedCouponCode(null);
      }
    }
  }, [pricingData, pricing, appliedCouponCode, isRepricing, t]);

  const onApplyCoupon = () => {
    const next = couponInput?.trim() || '';
    if (!next) {
      setCouponError(null);
      setAppliedCouponCode(null);
      return;
    }
    setAppliedCouponCode(next.toUpperCase());
  };

  const onRemoveCoupon = () => {
    setAppliedCouponCode(null);
    setCouponInput('');
    setCouponError(null);
  };

  const favoriteListings = useMemo(
    () =>
      favorites
        .map((fav) => {
          const listing = fav?.listing;
          if (!listing) return null;
          return {
            ...listing,
            favoriteStats: {
              ...listing.favoriteStats,
              favoriteCount: getListingFavoriteCount(listing),
              isFavorited: true,
              favorited: true,
            },
          };
        })
        .filter(Boolean),
    [favorites],
  );
  const suggestedFavorites = useMemo(() => {
    const inCart = new Set(cartItems.map((item) => item?.listing?.id));
    return favoriteListings.filter((listing) => !inCart.has(listing.id));
  }, [favoriteListings, cartItems]);

  const handleQuantityChange = (listingId, newQuantity) => {
    if (newQuantity < 1) return;
    const item = cartItems.find((ci) => ci?.listing?.id === listingId);
    const max = item?.listing?.quantity;
    if (max != null && Number.isFinite(Number(max)) && newQuantity > Number(max)) {
      updateCartItem(listingId, Number(max), '');
      notification?.showError(
        t('stock_limit_title', 'Stok sınırı'),
        t('stock_limit_desc', {
          defaultValue: 'En fazla {{count}} adet eklenebilir.',
          count: Number(max),
        }),
      );
      return;
    }
    updateCartItem(listingId, newQuantity, '');
  };

  const handleRemoveItem = (listingId) => {
    removeFromCart(listingId);
  };

  const handleClearCart = () => {
    clearCart();
    setShowClearModal(false);
  };

  if (isLoading) {
    return (
      <div className="bg-background-page">
        <PageContainer className="space-y-8 pb-16 pt-8" aria-busy="true">
          <Skeleton className="h-10 w-48" />
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="space-y-8 lg:col-span-7">
              {['a', 'b', 'c'].map((k) => (
                <div key={k} className="flex gap-5">
                  <Skeleton className="h-24 w-24 shrink-0 rounded-lg sm:h-32 sm:w-32" />
                  <div className="flex-1 space-y-3 pt-1">
                    <Skeleton className="h-6 w-3/4" />
                    <Skeleton className="h-5 w-1/3" />
                  </div>
                </div>
              ))}
            </div>
            <div className="lg:col-span-5">
              <Skeleton className="h-96 w-full rounded-xl" />
            </div>
          </div>
        </PageContainer>
      </div>
    );
  }

  return (
    <div className="bg-background-page">
      <PageContainer className="pb-16 pt-8">
        <PageHeader
          className="mb-6"
          title={t('shopping_cart', 'Sepetim')}
          subtitle={cartCount > 0 ? t('cart_item_total', { defaultValue: '{{total}} ürün', total: cartCount }) : null}
          actions={
            cartCount > 0 ? (
              <Button variant="ghost" onClick={() => setShowClearModal(true)} disabled={isClearingCart}>
                {t('clear_cart', 'Sepeti Temizle')}
              </Button>
            ) : null
          }
        />

        {cartError ? (
          <ErrorState
            title={t('cart_load_failed', 'Sepet yüklenemedi')}
            description={getErrorMessage(cartError, t('error_state_desc', 'Bağlantını kontrol edip tekrar dene.'))}
            onRetry={refetchItems}
          />
        ) : cartCount === 0 ? (
          <EmptyCartView
            isAuthenticated={isAuthenticated}
            favoritesLoading={favoritesLoading}
            favoritesError={favoritesError}
            onRetryFavorites={fetchFavorites}
            favoriteListings={favoriteListings}
            userId={user?.id}
          />
        ) : (
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start lg:gap-14">
            <div className="min-w-0 space-y-6 lg:col-span-7">
              <CartBundlesSection
                unlockedBundles={unlockedBundles}
                pendingBundles={pendingBundles}
                currency={currency}
              />

              <ul role="list" aria-label={t('your_items', 'Ürünleriniz')} className="divide-y divide-border-light">
                {cartItems.map((item) => (
                  <li key={item.id}>
                    <CartItemCard
                      item={item}
                      pricedLine={pricedLines.get(item.listing?.id)}
                      isRepricing={isRepricing}
                      onQuantityChange={handleQuantityChange}
                      onRemoveItem={handleRemoveItem}
                      isUpdating={isUpdatingCart}
                      isRemoving={isRemovingFromCart}
                    />
                  </li>
                ))}
              </ul>
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-5">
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
              <OrderSummary
                cartItems={cartItems}
                cartCount={cartCount}
                pricing={pricing}
                onCheckout={() => navigate(ROUTES.CHECKOUT, { state: { couponCode: appliedCouponCode } })}
                disabled={cartCount === 0 || !pricing || isRepricing}
                couponInput={couponInput}
                setCouponInput={setCouponInput}
                appliedCouponCode={appliedCouponCode}
                couponError={couponError}
                isPreviewLoading={isPreviewLoading}
                isRepricing={isRepricing}
                onApplyCoupon={onApplyCoupon}
                onRemoveCoupon={onRemoveCoupon}
                onOpenCouponsModal={() => setIsCouponsModalOpen(true)}
                isPremium={isPremium}
                onOpenPremiumModal={() => setIsPremiumModalOpen(true)}
              />
            </div>
          </div>
        )}

        {!cartError && cartCount > 0 && isAuthenticated && !favoritesError && (
          <div className="mt-16">
            <CartFavoritesSection listings={suggestedFavorites} isLoading={favoritesLoading} userId={user?.id} />
          </div>
        )}

        <ClearCartModal
          isOpen={showClearModal}
          onClose={() => setShowClearModal(false)}
          onConfirm={handleClearCart}
          isClearing={isClearingCart}
        />
        <ActiveCouponsModal
          isOpen={isCouponsModalOpen}
          onClose={() => setIsCouponsModalOpen(false)}
          onApply={(code) => {
            const c = typeof code === 'string' ? code.trim() : '';
            setCouponInput(c);
            setIsCouponsModalOpen(false);
            setAppliedCouponCode(c ? c.toUpperCase() : null);
          }}
        />
        <PremiumUpgradeModal
          isOpen={isPremiumModalOpen}
          onClose={() => setIsPremiumModalOpen(false)}
          featureHint={t('priority_shipping', 'Öncelikli Kargo')}
        />
      </PageContainer>
    </div>
  );
};

export default ShoppingCartPage;
