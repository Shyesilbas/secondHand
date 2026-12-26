import PageContainer from '@/common/components/layout/PageContainer';
import { useTranslation } from 'react-i18next';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { useListingData } from '../hooks/useListingData.js';
import { listingTypeRegistry } from '../config/listingConfig.js';
import { getListingTypeOptions } from '../config/listingTypeMeta.js';
import { LISTING_STATUS, NON_PURCHASABLE_TYPES } from '../types/index.js';
import { ROUTES } from '../../common/constants/routes.js';
import { listingStatusLabel } from '../../ai/utils/auraListingContext.js';
import { trackView } from '../services/listingAddonService.js';
import { getOrCreateSessionId } from '../../common/utils/sessionId.js';
import { getListingFavoriteCount } from '../../favorites/favorites.js';
import { ArrowLeft, ChevronRight, Sparkles } from 'lucide-react';
import Button, { buttonClasses } from '../../common/components/ui/Button.jsx';
import ErrorState from '../../common/components/ui/ErrorState.jsx';
import Skeleton from '../../common/components/ui/Skeleton.jsx';
import Alert from '../../common/components/ui/Alert.jsx';
import { useLoginPrompt } from '../../auth/hooks/useLoginPrompt.js';
import { useRestrictionFlags } from '../../complaint/hooks/useComplaints.js';
import { useCart } from '../../cart/hooks/useCart.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { formatCurrency, formatListingPrice } from '../../common/formatters.js';
import AuraSummary from '../../common/components/AuraSummary.jsx';
import ContactSellerButton from '../../chat/components/ContactSellerButton.jsx';
import SimilarListings from '../components/SimilarListings.jsx';
import ListingReviewsSection from '../../reviews/components/ListingReviewsSection.jsx';
import { optimizeCloudinaryUrl } from '../../common/utils/imageOptimizer.js';
import { useActiveReservationCount } from '../../cart/hooks/useActiveReservationCount.js';
import RecentlyViewedSection from '../components/RecentlyViewedSection.jsx';
import { useRecentlyViewed } from '../hooks/useRecentlyViewed.js';
import ListingGallery from '../components/ListingGallery.jsx';
import ListingBuyBox from '../components/ListingBuyBox.jsx';
import ListingSellerCard from '../components/ListingSellerCard.jsx';
import { MINUTE_MS } from '../../common/constants/time.js';

const ListingInfoModal = lazy(() => import('../components/ListingInfoModal.jsx'));
const MakeOfferModal = lazy(() => import('../../offer/components/MakeOfferModal.jsx'));

/* ── Helpers ─────────────────────────────────────────────── */

const LOW_STOCK_LIMIT = 10;
const DESCRIPTION_CLAMP_CHARS = 400;

const discountPercent = (original, sale) => {
  const o = parseFloat(original);
  const s = parseFloat(sale);
  if (!o || !s || o <= s) return null;
  return Math.round(((o - s) / o) * 100);
};

/* ── Sub-components ──────────────────────────────────────── */

// Mirrors the final geometry: photo on the left, price and actions on the right, sections below.
const DetailSkeleton = () => (
  <div className="min-h-screen bg-background-page pb-24">
    <PageContainer className="pt-4">
      <Skeleton className="mb-4 h-5 w-64" />
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-x-12 xl:gap-x-14">
        <div className="space-y-4 lg:col-span-7">
          <Skeleton className="aspect-square w-full rounded-xl" />
          <div className="hidden gap-3 sm:flex">
            {['a', 'b', 'c', 'd'].map((k) => (
              <Skeleton key={k} className="h-20 w-20 shrink-0 rounded-md" />
            ))}
          </div>
        </div>
        <div className="space-y-6 lg:col-span-5">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-12 w-48" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      </div>
    </PageContainer>
  </div>
);

// `error` is set when the request failed and can be retried; without it the listing does not exist any more.
const DetailError = ({ error, onRetry }) => {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background-page p-4">
      <ErrorState
        title={error ? t('listing_load_failed', 'İlan yüklenemedi.') : t('listing_unavailable', 'İlan Kullanılamıyor')}
        description={
          error || t('listing_unavailable_desc', 'Bu ilan yayından kaldırılmış, satılmış veya silinmiş olabilir.')
        }
        onRetry={onRetry}
        className="w-full max-w-md"
      />
      <Link to={ROUTES.LISTINGS} className={buttonClasses('secondary', 'sm')}>
        <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden />
        <span>{t('back_to_listings', 'İlanlara Dön')}</span>
      </Link>
    </div>
  );
};

const DetailSection = ({ id, title, action, children }) => (
  <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-32">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <h2 id={`${id}-title`} className="text-xl font-semibold tracking-tight text-text-primary">
        {title}
      </h2>
      {action}
    </div>
    {children}
  </section>
);

/* ── Main Page ───────────────────────────────────────────── */

const ListingDetailPage = () => {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthState();
  const { listing, isLoading, error, notFound, refetch: fetchListing } = useListingData(id);
  const { addToCart, isAddingToCart, isInCart } = useCart({ loadCartItems: true });
  const itemIsInCart = isInCart(listing?.id);
  const [isOfferModalOpen, setIsOfferModalOpen] = useState(false);
  const [isInsightsOpen, setIsInsightsOpen] = useState(false);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const { showError } = useNotification();
  const [copiedLink, setCopiedLink] = useState(false);
  const trackedListingRef = useRef(null);
  const promptLogin = useLoginPrompt();
  const { canCheckout, canMakeOffers } = useRestrictionFlags();

  const { cartReservations, activeViewers } = useActiveReservationCount(listing?.id, {
    enablePolling: true,
    pollInterval: 10 * MINUTE_MS,
  });

  const images = useMemo(() => {
    const urls = listing?.imageUrls?.length > 0 ? listing.imageUrls : listing?.imageUrl ? [listing.imageUrl] : [];
    return [...new Set(urls.filter(Boolean))];
  }, [listing?.imageUrls, listing?.imageUrl]);

  const isOwner = isAuthenticated && user?.id === listing?.sellerId;
  const hasCampaign =
    listing?.campaignId &&
    listing?.campaignPrice != null &&
    parseFloat(listing?.campaignPrice) < parseFloat(listing?.price);
  const displayPrice = hasCampaign ? listing?.campaignPrice : listing?.price;
  const discount = hasCampaign ? discountPercent(listing?.price, listing?.campaignPrice) : null;
  const favoriteCount = getListingFavoriteCount(listing);

  const { addRecentlyViewed } = useRecentlyViewed();

  /* Save to recently viewed */
  useEffect(() => {
    if (listing?.id) {
      addRecentlyViewed(listing);
    }
  }, [listing, addRecentlyViewed]);

  /* Track view */
  useEffect(() => {
    if (listing && trackedListingRef.current !== listing.id && !isOwner) {
      trackedListingRef.current = listing.id;
      trackView(listing.id, getOrCreateSessionId(), navigator.userAgent);
    }
  }, [listing, isOwner]);

  /* Collapse the description when navigating to another listing */
  useEffect(() => {
    setIsDescriptionExpanded(false);
  }, [id]);

  /* SEO */
  useEffect(() => {
    if (!listing) return;
    const prevTitle = document.title;
    document.title = `${listing.title} - ${formatCurrency(displayPrice, listing.currency)} | SecondHand`;
    const schemaId = 'listing-structured-data';
    let scriptEl = document.getElementById(schemaId);
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = schemaId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify({
      '@context': 'https://schema.org/',
      '@type': 'Product',
      name: listing.title,
      image: listing.imageUrl ? optimizeCloudinaryUrl(listing.imageUrl, { width: 1200 }) : '',
      description: listing.description || '',
      offers: {
        '@type': 'Offer',
        price: displayPrice?.toString(),
        priceCurrency: listing.currency || 'TRY',
        availability:
          listing.status === LISTING_STATUS.ACTIVE && Number(listing.quantity ?? 1) > 0
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
      },
    });
    return () => {
      document.title = prevTitle;
      document.getElementById(schemaId)?.remove();
    };
  }, [listing, displayPrice]);

  /* Share */
  const handleShare = useCallback(async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: listing?.title || t('secondhand_listing', 'SecondHand İlanı'),
          url,
        });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return; // The user closed the share sheet
      }
    }
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(url);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2200);
      } catch {
        showError(null, t('copy_link_failed', 'Bağlantı kopyalanamadı.'), { toast: true });
      }
    }
  }, [listing?.title, showError, t]);

  /* ── Render ──────────────────────────────────────────── */

  if (isLoading) return <DetailSkeleton />;
  if (notFound) return <DetailError />;
  if (error) return <DetailError error={error} onRetry={fetchListing} />;
  if (!listing) return null;

  const DetailsComponent = listingTypeRegistry[listing.type]?.detailsComponent;
  const isPurchasableType = !NON_PURCHASABLE_TYPES.includes(listing.type);
  const isActive = listing.status === LISTING_STATUS.ACTIVE;
  const typeLabel = t(
    `category_${String(listing.type).toLowerCase()}`,
    getListingTypeOptions().find((o) => o.value === listing.type)?.label ?? listing.type,
  );
  const locationLabel =
    [listing.district, listing.city].filter(Boolean).join(', ') || t('location_not_specified', 'Konum belirtilmedi');
  const shouldClampDescription = listing.description?.length > DESCRIPTION_CLAMP_CHARS;

  const stockCount = Number(listing.quantity);
  const hasStockInfo = listing.quantity != null && Number.isFinite(stockCount);
  const canPurchase = !isOwner && isPurchasableType && isActive && !(hasStockInfo && stockCount === 0);
  // Vehicles and real estate are single items sold by contact, so a unit count says nothing there.
  const stock =
    !hasStockInfo || !isPurchasableType
      ? null
      : stockCount === 0
        ? { label: t('out_of_stock', 'Tükendi') }
        : stockCount < LOW_STOCK_LIMIT
          ? { isUrgent: true, label: t('stock_last_n', { defaultValue: 'Son {{count}} adet', count: stockCount }) }
          : { label: t('stock_in_n', { defaultValue: 'Stokta, {{count}} adet', count: stockCount }) };

  const socialProof = [
    cartReservations > 0 &&
      t('social_in_carts', { defaultValue: '{{count}} kişinin sepetinde', count: cartReservations }),
    activeViewers > 0 &&
      t('social_viewed_24h', { defaultValue: 'Son 24 saatte {{count}} kişi inceledi', count: activeViewers }),
  ].filter(Boolean);

  const hasReviews = Number(listing.reviewStats?.totalReviews ?? 0) > 0;

  const handleCartClick = () => {
    if (!isAuthenticated) promptLogin();
    else if (itemIsInCart) navigate(ROUTES.SHOPPING_CART);
    else addToCart(listing.id);
  };
  const openAura = () => navigate(ROUTES.AURA_CHAT, { state: { listing } });
  const openOffer = () => (isAuthenticated ? setIsOfferModalOpen(true) : promptLogin());
  const showMobileBar = !isOwner;

  return (
    <div className="min-h-screen bg-background-page text-text-primary">
      {isOfferModalOpen && (
        <Suspense fallback={null}>
          <MakeOfferModal isOpen={isOfferModalOpen} onClose={() => setIsOfferModalOpen(false)} listing={listing} />
        </Suspense>
      )}
      {isInsightsOpen && (
        <Suspense fallback={null}>
          <ListingInfoModal
            isOpen={isInsightsOpen}
            onClose={() => setIsInsightsOpen(false)}
            listing={listing}
            displayPrice={displayPrice}
            isOwner={isOwner}
            onListingPage
          />
        </Suspense>
      )}

      <PageContainer className="pb-16 pt-4">
        <nav
          className="mb-4 flex min-w-0 items-center gap-1.5 text-sm text-text-tertiary"
          aria-label={t('breadcrumb', 'Sayfa yolu')}
        >
          <Link to={ROUTES.LISTINGS} className="shrink-0 hover:text-text-primary transition-colors">
            {t('all_listings', 'Tüm ilanlar')}
          </Link>
          <ChevronRight className="h-4 w-4 shrink-0 text-text-muted" strokeWidth={1.5} aria-hidden />
          <Link
            to={`${ROUTES.LISTINGS}?category=${listing.type}`}
            className="shrink-0 text-text-secondary transition-colors hover:text-text-primary"
          >
            {typeLabel}
          </Link>
          <ChevronRight className="hidden h-4 w-4 shrink-0 text-text-muted md:block" strokeWidth={1.5} aria-hidden />
          <span className="hidden truncate text-text-secondary md:inline" aria-current="page">
            {listing.title}
          </span>
        </nav>

        {!isActive && (
          <div className="mb-4">
            <Alert
              type="warning"
              message={t('listing_not_active', {
                defaultValue: 'Bu ilan şu anda satışta değil ({{status}}).',
                status: listingStatusLabel(listing.status),
              })}
            />
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-x-12 xl:gap-x-14">
          <div className="min-w-0 lg:col-span-7">
            <ListingGallery key={listing.id} images={images} title={listing.title} />
          </div>

          <aside className="min-w-0 lg:col-span-5">
            <ListingBuyBox
              listing={listing}
              locationLabel={locationLabel}
              price={{ display: displayPrice, hasCampaign, discount }}
              isOwner={isOwner}
              canPurchase={canPurchase}
              stock={stock}
              socialProof={isOwner ? [] : socialProof}
              favoriteCount={favoriteCount}
              cartReservations={cartReservations}
              cart={{ onClick: handleCartClick, isAdding: isAddingToCart, isInCart: itemIsInCart }}
              onMakeOffer={openOffer}
              onShowInsights={() => setIsInsightsOpen(true)}
              onShare={handleShare}
              copiedLink={copiedLink}
              onChanged={fetchListing}
            />
            <ListingSellerCard listing={listing} isOwner={isOwner} />
          </aside>
        </div>

        {/* On phones: description, specs, reviews. From lg up the specs sit beside the other two. */}
        <div className="mt-12 grid grid-cols-1 gap-x-12 gap-y-12 lg:mt-16 lg:grid-cols-12 lg:grid-rows-[auto_1fr] xl:gap-x-14">
          <div className="min-w-0 lg:col-span-7 lg:col-start-1 lg:row-start-1">
            <DetailSection id="description" title={t('about_this_item', 'Bu ürün hakkında')}>
              <p
                className={`max-w-prose whitespace-pre-wrap break-words text-base leading-relaxed text-text-secondary ${
                  shouldClampDescription && !isDescriptionExpanded ? 'line-clamp-6' : ''
                }`}
              >
                {listing.description || t('no_description_provided', 'Bu ilan için açıklama girilmemiş.')}
              </p>
              {shouldClampDescription && (
                <button
                  type="button"
                  onClick={() => setIsDescriptionExpanded((v) => !v)}
                  aria-expanded={isDescriptionExpanded}
                  className="mt-3 rounded text-sm font-semibold text-text-link hover:text-text-linkHover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
                >
                  {isDescriptionExpanded ? t('show_less', 'Daha az göster') : t('read_more', 'Daha fazla oku')}
                </button>
              )}
            </DetailSection>
          </div>

          {DetailsComponent && (
            <div className="min-w-0 lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1">
              <DetailSection id="specs" title={t('specifications', 'Özellikler')}>
                <DetailsComponent key={listing.id} listing={listing} />
              </DetailSection>
            </div>
          )}

          <div className="min-w-0 space-y-12 lg:col-span-7 lg:col-start-1">
            <DetailSection
              id="aura"
              title={
                hasReviews
                  ? t('aura_listing_analysis', 'Aura analizi')
                  : t('aura_listing_question', 'Bu ilanı Aura ile değerlendir')
              }
              action={
                <Button variant="soft" onClick={openAura}>
                  <Sparkles className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                  <span>{t('ask_aura', "Aura'ya Sor")}</span>
                </Button>
              }
            >
              {hasReviews ? (
                <AuraSummary type="listing" id={listing.id} textClassName="text-base" />
              ) : (
                <p className="text-base text-text-secondary">
                  {t('aura_listing_question_desc', 'Fiyatını, durumunu ve benzer ilanları sorabilirsin.')}
                </p>
              )}
            </DetailSection>

            {isPurchasableType && (
              <DetailSection id="reviews" title={t('product_reviews', 'Ürün Değerlendirmeleri')}>
                <ListingReviewsSection listing={listing} />
              </DetailSection>
            )}
          </div>
        </div>

        <div className="mt-16 space-y-14">
          <SimilarListings currentListing={listing} />
          <RecentlyViewedSection currentListingId={listing.id} />
        </div>
      </PageContainer>

      {/* Sticky, not fixed: at the end of the page it rests above the footer instead of covering it. */}
      {showMobileBar && (
        <div className="sticky bottom-0 z-40 border-t border-border bg-background-primary px-4 py-3 lg:hidden">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="whitespace-nowrap text-lg font-bold leading-tight tracking-tight tabular-nums text-text-price">
                {formatListingPrice(displayPrice, listing.currency)}
              </p>
              {hasCampaign && (
                <p className="truncate text-sm tabular-nums text-text-muted line-through">
                  {formatListingPrice(listing.price, listing.currency)}
                </p>
              )}
            </div>
            {canPurchase ? (
              <div className="flex shrink-0 items-center gap-2">
                <Button variant="soft" className="h-11 !px-3" onClick={openOffer} disabled={!canMakeOffers}>
                  {t('make_offer', 'Teklif Ver')}
                </Button>
                <Button className="h-11 !px-3" onClick={handleCartClick} disabled={isAddingToCart || !canCheckout}>
                  {isAddingToCart
                    ? t('adding_to_cart', 'Ekleniyor...')
                    : itemIsInCart
                      ? t('go_to_cart_short', 'Sepete git')
                      : t('add_to_cart', 'Sepete Ekle')}
                </Button>
              </div>
            ) : (
              <ContactSellerButton
                listing={listing}
                variant="primary"
                label={t('send_message', 'Mesaj gönder')}
                className="h-11 shrink-0"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ListingDetailPage;
