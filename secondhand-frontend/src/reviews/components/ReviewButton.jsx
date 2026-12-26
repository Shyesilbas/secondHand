import { useTranslation } from 'react-i18next';
import { Star } from 'lucide-react';
import { useState } from 'react';
import ReviewModal from './ReviewModal.jsx';
import Button from '../../common/components/ui/Button.jsx';

// `existingReview` comes from the caller's review query; after creation the caller refetches it.
const ReviewButton = ({
  orderItem,
  onReviewCreated,
  existingReview = null,
  canReview = false,
  reviewsLoading = false,
}) => {
  const { t } = useTranslation();
  const [showModal, setShowModal] = useState(false);
  // `canReview` is the order's backend REVIEW action (same rule as review creation).
  if (!canReview) {
    return null;
  }
  if (existingReview) {
    return (
      <div className="text-sm">
        <div className="flex items-center gap-1 text-text-secondary">
          <Star className="h-4 w-4 fill-current text-status-warning-text" strokeWidth={1.5} aria-hidden />
          <span className="tabular-nums">
            {t('reviewed')} ({existingReview.rating}/5)
          </span>
        </div>
        {existingReview.comment && (
          <p className="mt-1 line-clamp-2 max-w-xs text-sm text-text-secondary">{existingReview.comment}</p>
        )}
      </div>
    );
  }
  return (
    <>
      <Button
        size="sm"
        onClick={(e) => {
          e.stopPropagation();
          setShowModal(true);
        }}
        disabled={reviewsLoading}
      >
        {reviewsLoading ? t('review_msg_checking', 'Kontrol ediliyor...') : t('review_msg_review', 'Değerlendir')}
      </Button>

      <ReviewModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        orderItem={orderItem}
        onReviewCreated={onReviewCreated}
      />
    </>
  );
};
export default ReviewButton;
