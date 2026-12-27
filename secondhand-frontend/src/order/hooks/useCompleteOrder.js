import { useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { orderService } from '../services/orderService.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { useOrderRefresh } from './useOrderRefresh.js';

/** Buyer's delivery approval: asks first, completes the order, then refreshes every order view. */
export const useCompleteOrder = () => {
  const { t } = useTranslation();
  const notification = useNotification();
  const refresh = useOrderRefresh();
  const { mutate, isPending: isCompleting } = useMutation({
    mutationFn: (orderId) => orderService.completeOrder(orderId),
    onSuccess: () => {
      notification.showSuccess(null, t('order_msg_completed', 'Sipariş onaylandı.'));
      refresh();
    },
    onError: (error) =>
      notification.showError(
        null,
        getErrorMessage(error, t('order_msg_complete_order_failed', 'Sipariş onaylanamadı.')),
      ),
  });

  const completeOrder = useCallback(
    (orderId) => {
      notification.showConfirmation(
        t('order_msg_confirm_order_modal_title', 'Siparişi onaylıyor musun?'),
        t(
          'order_msg_confirm_order_modal_body',
          'Siparişi teslim aldığını onaylamak üzeresin. Onayladıktan sonra bu ekrandan siparişi iptal edemez veya iade talep edemezsin. Devam etmeden önce üründen memnun olduğundan emin ol.',
        ),
        () => mutate(orderId),
        {
          confirmLabel: t('order_msg_confirm_order_button', 'Siparişi onayla'),
          cancelLabel: t('order_msg_cancel_order_button', 'Vazgeç'),
        },
      );
    },
    [mutate, notification, t],
  );

  return { completeOrder, isCompleting };
};
