import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { paymentService } from '../../payments/services/paymentService.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { ORDER_DEFAULTS } from '../constants/orderUiConstants.js';

/** Finds the order's payment among the viewer's recent payments and holds it for `PaymentReceiptModal`. */
export const useOrderReceipt = () => {
  const { t } = useTranslation();
  const notification = useNotification();
  const [payment, setPayment] = useState(null);

  const openReceipt = useCallback(
    async (paymentReference) => {
      try {
        const payments = await paymentService.getMyPayments(
          ORDER_DEFAULTS.INITIAL_PAGE,
          ORDER_DEFAULTS.SEARCH_PAYMENT_FETCH_SIZE,
        );
        const found = (payments.content || []).find((p) => String(p.paymentId) === String(paymentReference));
        if (found) setPayment(found);
        else
          notification.showError(
            t('receipt', 'Makbuz'),
            t('order_msg_receipt_not_found', 'Bu ödemenin makbuzu son ödemeleriniz arasında bulunamadı.'),
          );
      } catch (err) {
        notification.showError(
          t('receipt', 'Makbuz'),
          getErrorMessage(err, t('order_msg_receipt_load_failed', 'Makbuz yüklenemedi. Lütfen tekrar deneyin.')),
        );
      }
    },
    [notification, t],
  );

  const closeReceipt = useCallback(() => setPayment(null), []);
  return { payment, openReceipt, closeReceipt };
};
