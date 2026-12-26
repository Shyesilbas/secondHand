import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { REVIEW_LIMITS } from '../reviewConstants.js';
import { formatReviewDate } from '../utils/reviewDateFormat.js';
import { RatingStarsDisplay } from './RatingStarsDisplay.jsx';
import { ROUTES } from '../../common/constants/routes.js';

/** One review as a row; put rows inside a `divide-y` list. */
const ReviewCard = ({
  review,
  // 'given' shows the reviewed user instead of the reviewer (the page owner wrote it).
  perspective = 'received',
  // link to the reviewed listing (off inside the listing's own page).
  showListing = false,
}) => {
  const { t } = useTranslation();
  const nameText = `${review.reviewerName || ''} ${review.reviewerSurname || ''}`.trim() || t('buyer', 'Alıcı');
  const isGiven = perspective === 'given';
  const personId = isGiven ? review.reviewedUserId : review.reviewerId;
  const personName = isGiven
    ? `${review.reviewedUserName || ''} ${review.reviewedUserSurname || ''}`.trim() || t('user', 'Kullanıcı')
    : nameText;
  const personLabel = isGiven ? t('review_given_to', { defaultValue: '{{name}} için', name: personName }) : personName;
  const inlineListingId =
    review?.listingId != null && String(review.listingId).trim() !== '' ? String(review.listingId).trim() : '';
  return (
    <article className="flex items-start gap-3 py-4">
      <div
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background-tertiary text-sm font-medium text-text-secondary"
        aria-hidden
      >
        {personName[0]?.toUpperCase() || '?'}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          {personId && showListing ? (
            <Link
              to={ROUTES.USER_PROFILE(personId)}
              className="truncate rounded text-sm font-medium text-text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              {personLabel}
            </Link>
          ) : (
            <p className="truncate text-sm font-medium text-text-primary">{personLabel}</p>
          )}
          <time className="shrink-0 text-sm tabular-nums text-text-tertiary" dateTime={review.createdAt}>
            {formatReviewDate(review.createdAt)}
          </time>
        </div>
        <div className="mt-1 flex gap-0.5">
          <RatingStarsDisplay value={review.rating} iconClassName="h-3.5 w-3.5" mode="ceil" />
          <span className="sr-only">
            {review.rating}/{REVIEW_LIMITS.MAX_RATING}
          </span>
        </div>
        {review.comment ? (
          <p className="mt-2 max-w-prose break-words text-base leading-relaxed text-text-secondary">{review.comment}</p>
        ) : null}
        {showListing && review.listingTitle ? (
          <p className="mt-2 min-w-0 truncate text-sm text-text-tertiary">
            {t('review_listing_label', 'İlan')}:{' '}
            {inlineListingId ? (
              <Link
                to={ROUTES.LISTING_DETAIL(inlineListingId)}
                className="rounded text-text-secondary hover:text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
              >
                {review.listingTitle}
              </Link>
            ) : (
              <span className="text-text-secondary">{review.listingTitle}</span>
            )}
            {review.listingNo ? <span className="tabular-nums"> · #{review.listingNo}</span> : null}
          </p>
        ) : null}
      </div>
    </article>
  );
};
export default ReviewCard;
