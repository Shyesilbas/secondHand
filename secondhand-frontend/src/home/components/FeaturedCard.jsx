import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Image as ImageIcon, Star } from 'lucide-react';
import { ROUTES } from '../../common/constants/routes.js';
import { formatListingPrice } from '../../common/formatters.js';
import { listingPricing } from '../../listing/utils/listingPricing.js';
import { fitCloudinaryUrl } from '../../common/utils/imageOptimizer.js';

/** Low, wide card of the featured strip: photo on the left, title and price next to it. */
const FeaturedCard = ({ listing }) => {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const reviewCount = Number(listing.reviewStats?.totalReviews ?? 0);
  const rating = Number(listing.reviewStats?.averageRating ?? 0).toFixed(1);

  return (
    <Link
      to={ROUTES.LISTING_DETAIL(listing.id)}
      className="flex h-32 overflow-hidden rounded-lg border border-border-light bg-background-primary transition duration-150 hover:border-border hover:shadow-md focus-ring focus-visible:ring-inset sm:h-36"
    >
      <span className="flex aspect-square h-full shrink-0 items-center justify-center bg-secondary-200 text-text-muted">
        {listing.imageUrl && !failed ? (
          <img
            src={fitCloudinaryUrl(listing.imageUrl, { width: 320, height: 320 })}
            alt=""
            decoding="async"
            onError={() => setFailed(true)}
            className="h-full w-full object-contain"
          />
        ) : (
          <ImageIcon className="h-8 w-8" strokeWidth={1.5} aria-hidden />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-center gap-1 p-4">
        <span className="line-clamp-2 break-words text-sm font-medium text-text-primary">{listing.title}</span>
        <span className="text-lg font-bold tabular-nums tracking-tight text-text-price">
          {formatListingPrice(listingPricing(listing).currentPrice, listing.currency)}
        </span>
        {reviewCount > 0 && (
          <span className="inline-flex items-center gap-1 text-sm tabular-nums text-text-tertiary">
            <Star className="h-3.5 w-3.5 fill-current text-status-warning" strokeWidth={1.5} aria-hidden />
            <span aria-hidden>
              {rating} ({reviewCount})
            </span>
            <span className="sr-only">
              {t('listing_rating_aria', {
                defaultValue: '{{rating}} puan, {{count}} değerlendirme',
                rating,
                count: reviewCount,
              })}
            </span>
          </span>
        )}
      </span>
    </Link>
  );
};

export default FeaturedCard;
