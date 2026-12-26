import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Image as ImageIcon, Star } from 'lucide-react';
import PageContainer from '../../common/components/layout/PageContainer.jsx';
import Skeleton from '../../common/components/ui/Skeleton.jsx';
import { buttonClasses } from '../../common/components/ui/Button.jsx';
import { ROUTES } from '../../common/constants/routes.js';
import { formatListingPrice } from '../../common/formatters.js';
import { fitCloudinaryUrl } from '../../common/utils/imageOptimizer.js';
import { useShowcaseQueries } from '../../showcase/hooks/queries.js';
import { HOME_SHOWCASE_QUERY } from './homeLayout.js';

const PANEL = 'grid overflow-hidden rounded-lg border border-border-light bg-background-primary lg:grid-cols-12';
const TITLE = 'text-2xl font-bold tracking-tight text-text-primary sm:text-4xl';

const salePrice = (listing) =>
  listing.campaignId && listing.campaignPrice != null && Number(listing.campaignPrice) < Number(listing.price)
    ? listing.campaignPrice
    : listing.price;

const HeroPhoto = ({ listing, className = '' }) => {
  const [failed, setFailed] = useState(false);
  return (
    <Link
      to={ROUTES.LISTING_DETAIL(listing.id)}
      aria-label={listing.title}
      className={`relative block aspect-16/11 overflow-hidden bg-secondary-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus lg:col-span-7 ${className}`}
    >
      {listing.imageUrl && !failed ? (
        <img
          src={fitCloudinaryUrl(listing.imageUrl, { width: 1408, height: 968 })}
          alt=""
          fetchPriority="high"
          decoding="async"
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-contain"
        />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center text-text-muted">
          <ImageIcon className="h-10 w-10" strokeWidth={1.5} aria-hidden />
        </span>
      )}
    </Link>
  );
};

const HeroText = ({ children, className = '' }) => (
  <div className={`flex min-w-0 flex-col justify-center gap-4 p-6 sm:p-10 xl:p-14 ${className}`}>{children}</div>
);

// Signed-in users know what the site is, so the newest featured listing leads the page.
const FeaturedHero = ({ listing }) => {
  const { t } = useTranslation();
  const reviewCount = Number(listing.reviewStats?.totalReviews ?? 0);
  const rating = Number(listing.reviewStats?.averageRating ?? 0);

  return (
    <div className={PANEL}>
      <HeroPhoto listing={listing} className="lg:order-last" />
      <HeroText className="lg:col-span-5">
        <h1 className="line-clamp-3 break-words text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">
          {listing.title}
        </h1>
        <p className="flex flex-wrap items-center gap-x-2 text-base text-text-secondary">
          {t('home_featured_listing', 'Öne çıkan ilan')}
          {reviewCount > 0 && (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Star className="h-4 w-4 fill-current text-status-warning" strokeWidth={1.5} aria-hidden />
              <span aria-hidden>
                {rating.toFixed(1)} ({reviewCount})
              </span>
              <span className="sr-only">
                {t('listing_rating_aria', {
                  defaultValue: '{{rating}} puan, {{count}} değerlendirme',
                  rating: rating.toFixed(1),
                  count: reviewCount,
                })}
              </span>
            </span>
          )}
        </p>
        <p className="text-2xl font-bold tabular-nums tracking-tight text-text-price">
          {formatListingPrice(salePrice(listing), listing.currency)}
        </p>
        <div className="mt-2 flex flex-wrap gap-3">
          <Link to={ROUTES.LISTING_DETAIL(listing.id)} className={buttonClasses('primary', 'lg')}>
            {t('home_go_to_listing', 'İlana git')}
          </Link>
          <Link to={ROUTES.LISTINGS} className={buttonClasses('secondary', 'lg')}>
            {t('explore_listings', 'İlanları keşfet')}
          </Link>
        </div>
      </HeroText>
    </div>
  );
};

// Guests first read what the marketplace promises; the featured listing shows what is on it.
const GuestHero = ({ listing }) => {
  const { t } = useTranslation();

  return (
    <div className={PANEL}>
      <HeroText className={listing ? 'lg:col-span-5' : 'max-w-3xl lg:col-span-12'}>
        <h1 className={TITLE}>{t('hero.title', 'Doğrudan alıcı ve satıcıdan ikinci el.')}</h1>
        <p className="text-base text-text-secondary sm:text-lg">
          {t('hero.subtitle_short', 'Ödemen, ürünü teslim aldığını onaylayana kadar güvencede kalır.')}
        </p>
        <div className="mt-2 flex flex-wrap gap-3">
          <Link to={ROUTES.LISTINGS} className={buttonClasses('primary', 'lg')}>
            {t('explore_listings', 'İlanları keşfet')}
          </Link>
          <Link to={ROUTES.LISTINGS_PREFILTER_CREATE} className={buttonClasses('secondary', 'lg')}>
            {t('create_listing', 'İlan ver')}
          </Link>
        </div>
      </HeroText>
      {listing && <HeroPhoto listing={listing} />}
    </div>
  );
};

/** Opening area of the home page. Without a featured listing guests keep the text and signed-in users go straight to the sections. */
const HeroSection = ({ isAuthenticated }) => {
  const { t } = useTranslation();
  const { showcases, loading } = useShowcaseQueries(HOME_SHOWCASE_QUERY);
  const listing = showcases[0]?.listing;

  if (isAuthenticated && !listing) {
    return (
      <>
        <h1 className="sr-only">{t('hero.title', 'Doğrudan alıcı ve satıcıdan ikinci el.')}</h1>
        {loading && (
          <PageContainer>
            <Skeleton className="h-96 w-full rounded-xl lg:h-[30rem]" />
          </PageContainer>
        )}
      </>
    );
  }

  return (
    <PageContainer>
      {isAuthenticated ? <FeaturedHero listing={listing} /> : <GuestHero listing={listing} />}
    </PageContainer>
  );
};

export default HeroSection;
