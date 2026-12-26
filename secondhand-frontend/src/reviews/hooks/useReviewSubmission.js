import { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { reviewService } from '../services/reviewService.js';
import { REVIEW_LIMITS } from '../reviewConstants.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';

/** createReview çağrısı + ortak doğrulama/hata metni (form + modal). */
export function useReviewSubmission() {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const clearError = useCallback(() => setError(null), []);

  const submitReview = useCallback(
    async ({ orderItemId, rating, comment, orderId, onSuccess }) => {
      if (rating < REVIEW_LIMITS.MIN_RATING) {
        setError(t('review_msg_rating_required', 'Göndermeden önce ürüne puan verin.'));
        return false;
      }

      setLoading(true);
      setError(null);

      try {
        await reviewService.createReview({
          orderItemId,
          rating,
          comment: comment?.trim() || null,
        });
        onSuccess?.({
          orderItemId,
          rating,
          comment: comment?.trim() || null,
          orderId,
        });
        return true;
      } catch (err) {
        setError(getErrorMessage(err, t('review_msg_unknown_error', 'Değerlendirme kaydedilemedi.')));
        return false;
      } finally {
        setLoading(false);
      }
    },
    [t],
  );

  return { submitReview, loading, error, setError, clearError };
}
