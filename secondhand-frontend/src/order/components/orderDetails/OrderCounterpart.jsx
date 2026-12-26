import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import ContactSellerButton from '../../../chat/components/ContactSellerButton.jsx';
import { ROUTES } from '../../../common/constants/routes.js';
import { useUserReviewStats } from '../../../reviews/hooks/useReviews.js';

const initialsOf = (name) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toLocaleUpperCase('tr');

/** The other side of the order: who they are, their rating, optional contact lines and a message button. */
const OrderCounterpart = ({ userId, name, lines = [], chatTarget, isDirectChat = false }) => {
  const { t } = useTranslation();
  const { stats } = useUserReviewStats(userId, { enabled: Boolean(userId) });
  const reviewCount = Number(stats?.totalReviews ?? 0);

  return (
    <div className="flex flex-wrap items-center gap-4">
      <span
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-secondary-200 text-lg font-bold text-text-primary"
        aria-hidden
      >
        {initialsOf(name)}
      </span>
      <div className="min-w-0 flex-1 basis-40">
        {userId ? (
          <Link
            to={ROUTES.USER_PROFILE(userId)}
            className="rounded-sm text-base font-bold text-text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            {name}
          </Link>
        ) : (
          <p className="text-base font-bold text-text-primary">{name}</p>
        )}
        {reviewCount > 0 && (
          <p className="flex items-center gap-1 text-sm tabular-nums text-text-tertiary">
            <Star className="h-4 w-4 fill-status-warning text-status-warning" strokeWidth={1.5} aria-hidden />
            {Number(stats.averageRating).toFixed(1)} ({reviewCount})
          </p>
        )}
        {lines.filter(Boolean).map((line) => (
          <p key={line} className="truncate text-sm tabular-nums text-text-tertiary">
            {line}
          </p>
        ))}
      </div>
      {chatTarget && (
        <ContactSellerButton
          listing={chatTarget}
          isDirectChat={isDirectChat}
          variant="soft"
          label={t('send_message', 'Mesaj gönder')}
        />
      )}
    </div>
  );
};

export default OrderCounterpart;
