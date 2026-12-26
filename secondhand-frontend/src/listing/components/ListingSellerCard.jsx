import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Award, Star } from 'lucide-react';
import { ROUTES } from '../../common/constants/routes.js';
import Skeleton from '../../common/components/ui/Skeleton.jsx';
import Badge from '../../common/components/ui/Badge.jsx';
import { FollowButton } from '../../follow/index.js';
import { useUserReviewStats } from '../../reviews/hooks/useReviews.js';
import { useAuthState } from '../../auth/AuthContext.jsx';

// Seller line under the purchase actions: identity, rating, membership and follow.
const ListingSellerCard = ({ listing, isOwner }) => {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuthState();
  // Seller review stats need a session on the backend, so guests get no rating row instead of a 401.
  const { stats, loading: isLoading } = useUserReviewStats(listing.sellerId, {
    enabled: Boolean(listing.sellerId) && isAuthenticated,
  });

  const fullName = [listing.sellerName, listing.sellerSurname].filter(Boolean).join(' ') || t('seller', 'Satıcı');
  const initial = (listing.sellerName?.[0] || 'S').toUpperCase();
  const memberSince = listing.sellerAccountCreationDate
    ? new Date(listing.sellerAccountCreationDate).getFullYear()
    : null;
  const reviewCount = Number(stats?.totalReviews ?? 0);
  const rating = Number(stats?.averageRating ?? 0);
  const profilePath = ROUTES.USER_PROFILE(listing.sellerId);

  return (
    <section
      className="mt-6 border-t border-border-light pt-6"
      aria-label={t('seller_information', 'Satıcı Bilgileri')}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={profilePath}
          className="group flex min-w-0 items-center gap-3.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-secondary-200 text-lg font-bold text-text-primary"
            aria-hidden
          >
            {initial}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-base font-bold text-text-primary group-hover:underline">
              {fullName}
            </span>
            <span className="flex flex-wrap items-center gap-x-1.5 text-sm tabular-nums text-text-tertiary">
              {isAuthenticated && isLoading && <Skeleton className="h-5 w-32" />}
              {isAuthenticated &&
                !isLoading &&
                (reviewCount > 0 ? (
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-4 w-4 fill-status-warning text-status-warning" strokeWidth={1.5} aria-hidden />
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
                ) : (
                  <span>{t('no_seller_reviews_yet', 'Henüz değerlendirme yok')}</span>
                ))}
              {memberSince && (
                <>
                  {isAuthenticated && <span aria-hidden>·</span>}
                  <span>
                    {t('member_since_year', { defaultValue: '{{year}} yılından beri üye', year: memberSince })}
                  </span>
                </>
              )}
            </span>
          </span>
        </Link>
        {!isOwner && <FollowButton userId={listing.sellerId} showDropdown />}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        {listing.sellerGreatSellerEligible && (
          <Badge variant="warning" icon={Award}>
            {t('great_seller_status', 'Harika Satıcı Statüsü')}
          </Badge>
        )}
        <Link to={profilePath} className="text-sm font-semibold text-text-link hover:text-text-linkHover">
          {t('seller_other_listings', 'Diğer ilanları')}
        </Link>
      </div>
    </section>
  );
};

export default ListingSellerCard;
