import { useCallback, useState } from 'react';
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
  const [isCompleting, setIsCompleting] = useState(false);

  const completeOrder = useCallback(
    (orderId) => {
      notification.showConfirmation(
        t('order_msg_confirm_order_modal_title', 'Siparişi onaylıyor musunuz?'),
        t(
          'order_msg_confirm_order_modal_body',
          'Siparişi teslim aldığınızı onaylamak üzeresiniz. Onayladıktan sonra bu ekrandan siparişi iptal edemez veya iade talep edemezsiniz. Devam etmeden önce üründen memnun olduğunuzdan emin olun.',
        ),
        async () => {
          setIsCompleting(true);
          try {
            await orderService.completeOrder(orderId);
            notification.showSuccess(null, t('order_msg_completed', 'Sipariş onaylandı.'));
            refresh();
          } catch (error) {
            notification.showError(
              null,
              getErrorMessage(error, t('order_msg_complete_order_failed', 'Sipariş onaylanamadı.')),
            );
          } finally {
            setIsCompleting(false);
          }
        },
        {
          confirmLabel: t('order_msg_confirm_order_button', 'Siparişi onayla'),
          cancelLabel: t('order_msg_cancel_order_button', 'Vazgeç'),
        },
      );
    },
    [notification, refresh, t],
  );

  return { completeOrder, isCompleting };
};
