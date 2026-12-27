import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { offerService } from '../../offer/services/offerService.js';
import { OFFER_STATUSES } from '../../offer/offerConstants.js';
import { OFFER_STATUS_PRESENTATION } from '../../offer/utils/offerPresentation.js';
import { useRestrictionFlags } from '../../complaint/hooks/useComplaints.js';
import { formatCurrency } from '../../common/formatters.js';
import { Badge, Button } from '../../common/components/ui/index.js';
import { buttonClasses } from '../../common/components/ui/buttonStyles.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { ROUTES } from '../../common/constants/routes.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { sameChatId } from '../chatIdUtils.js';

/** An offer inside the conversation: the receiver answers it here, the buyer pays an accepted one. */
export const InChatOfferCard = ({ message, currentUserId }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { canCheckout } = useRestrictionFlags();
  const { showError } = useNotification();
  const { offerId } = message;
  const status = message.offerStatus || OFFER_STATUSES.PENDING;
  const presentation = OFFER_STATUS_PRESENTATION[status] ?? OFFER_STATUS_PRESENTATION[OFFER_STATUSES.PENDING];

  const answer = useMutation({
    mutationFn: (accept) => (accept ? offerService.acceptOffer(offerId) : offerService.rejectOffer(offerId)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.chat.messages(currentUserId, message.chatRoomId) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.offers.all });
    },
    onError: (error) =>
      showError(null, getErrorMessage(error, t('offer_msg_update_failed', 'Teklif güncellenemedi. Tekrar dene.'))),
  });

  const canAnswer = status === OFFER_STATUSES.PENDING && !sameChatId(message.senderId, currentUserId);
  const label = (accept, text) =>
    answer.isPending && answer.variables === accept ? t('processing', 'İşleniyor…') : text;

  return (
    <div className="w-full max-w-xs rounded-lg border border-border-light bg-background-primary p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">{t('offered_price', 'Teklif Tutarı')}</p>
        <Badge variant={presentation.variant} size="sm">
          {t(presentation.labelKey)}
        </Badge>
      </div>
      <p className="mt-1 text-xl font-bold tabular-nums tracking-tight text-text-price">
        {formatCurrency(message.offerPrice, message.currency || 'TRY')}
      </p>
      {message.listingTitle && <p className="mt-1 truncate text-sm text-text-tertiary">{message.listingTitle}</p>}

      {canAnswer && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="soft" size="sm" disabled={answer.isPending || !offerId} onClick={() => answer.mutate(false)}>
            {label(false, t('reject', 'Reddet'))}
          </Button>
          <Button size="sm" disabled={answer.isPending || !offerId} onClick={() => answer.mutate(true)}>
            {label(true, t('accept', 'Kabul et'))}
          </Button>
        </div>
      )}

      {status === OFFER_STATUSES.ACCEPTED && canCheckout && (
        <Link to={`${ROUTES.CHECKOUT}?offerId=${offerId}`} className={`${buttonClasses('primary', 'sm')} mt-4 w-full`}>
          {t('proceed_to_checkout', 'Alışverişi Tamamla')}
        </Link>
      )}
    </div>
  );
};
