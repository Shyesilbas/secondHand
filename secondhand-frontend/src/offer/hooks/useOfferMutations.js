import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { offerService } from '../services/offerService.js';

// The refresh and the message belong to the mutation, so they also run when the dialog was closed meanwhile.
const useOfferMutation = (mutationFn, successMessage) => {
  const queryClient = useQueryClient();
  const { showSuccess } = useNotification();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.offers.all });
      showSuccess(null, successMessage);
    },
  });
};

/** `mutate({ listingId, quantity, totalPrice })` */
export const useCreateOffer = () => {
  const { t } = useTranslation();
  return useOfferMutation((payload) => offerService.create(payload), t('offer_msg_offer_sent', 'Teklifin gönderildi.'));
};

/** `mutate({ offerId, quantity, totalPrice })` */
export const useCounterOffer = () => {
  const { t } = useTranslation();
  return useOfferMutation(
    ({ offerId, ...payload }) => offerService.counter(offerId, payload),
    t('offer_msg_counter_sent', 'Karşı teklifin gönderildi.'),
  );
};
