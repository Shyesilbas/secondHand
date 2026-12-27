import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { reviewService } from '../services/reviewService.js';

/** `submitReview({ orderItemId, rating, comment, orderId, onSuccess })`; `onSuccess` gets the saved values. */
export function useReviewSubmission() {
  const { t } = useTranslation();
  const { mutate, isPending, error, reset } = useMutation({
    mutationFn: ({ orderItemId, rating, comment }) =>
      reviewService.createReview({ orderItemId, rating, comment: comment.trim() || null }),
    onSuccess: (_, { orderItemId, rating, comment, orderId, onSuccess }) =>
      onSuccess({ orderItemId, rating, comment: comment.trim() || null, orderId }),
  });

  return {
    submitReview: mutate,
    loading: isPending,
    error: error ? getErrorMessage(error, t('review_msg_unknown_error', 'Değerlendirme kaydedilemedi.')) : null,
    clearError: reset,
  };
}
