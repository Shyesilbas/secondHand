import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ORDER_LIMITS } from '../constants/orderUiConstants.js';
import { orderService } from '../services/orderService.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';

export const useOrderDetailActions = ({
  isSellerView,
  selectedOrder,
  orderNotes,
  selectedShippingAddressId,
  selectedBillingAddressId,
  onChanged,
  notification,
  setIsEditingAddress,
  setIsEditingNotes,
}) => {
  const { t } = useTranslation();

  const feedback = ({ success, failure, onSaved }) => ({
    onSuccess: () => {
      onSaved?.();
      notification.showSuccess(null, success);
      onChanged?.();
    },
    onError: (error) => notification.showError(null, getErrorMessage(error, failure)),
  });

  const rename = useMutation({
    mutationFn: (name) => orderService.updateOrderName(selectedOrder.id, name),
    ...feedback({
      success: t('order_msg_name_updated', 'Sipariş adı güncellendi.'),
      failure: t('order_msg_update_name_failed', 'Sipariş adı güncellenemedi.'),
    }),
  });
  const cancel = useMutation({
    mutationFn: (payload) => orderService.cancelOrder(selectedOrder.id, payload),
    ...feedback({
      success: t('order_msg_cancelled', 'Sipariş iptal edildi.'),
      failure: t('order_msg_cancel_order_failed', 'Sipariş iptal edilemedi.'),
    }),
  });
  const refund = useMutation({
    mutationFn: (payload) => orderService.refundOrder(selectedOrder.id, payload),
    ...feedback({
      success: t('order_msg_refund_requested', 'İade talebin alındı.'),
      failure: t('order_msg_request_refund_failed', 'İade talebi oluşturulamadı.'),
    }),
  });
  const ship = useMutation({
    mutationFn: (payload) => orderService.shipOrder(selectedOrder.id, payload),
    ...feedback({
      success: t('order_msg_shipped', 'Sipariş kargoya verildi olarak işaretlendi.'),
      failure: t('order_msg_ship_failed', 'Sipariş kargoya verildi olarak işaretlenemedi.'),
    }),
  });
  const saveAddress = useMutation({
    mutationFn: () =>
      orderService.updateOrderAddress(selectedOrder.id, selectedShippingAddressId, selectedBillingAddressId),
    ...feedback({
      success: t('order_msg_address_updated', 'Sipariş adresi güncellendi.'),
      failure: t('order_msg_update_address_failed', 'Adres güncellenemedi.'),
      onSaved: () => setIsEditingAddress(false),
    }),
  });
  const saveNotes = useMutation({
    mutationFn: () => orderService.updateOrderNotes(selectedOrder.id, orderNotes),
    ...feedback({
      success: t('order_msg_notes_updated', 'Sipariş notu güncellendi.'),
      failure: t('order_msg_update_notes_failed', 'Sipariş notu güncellenemedi.'),
      onSaved: () => setIsEditingNotes(false),
    }),
  });

  const isProcessing = cancel.isPending || refund.isPending || ship.isPending;

  /** Resolves true when the name was saved, so the caller can close its input. */
  const handleSaveName = async (name) => {
    if (isSellerView) return false;
    if (name.length > ORDER_LIMITS.ORDER_NAME_MAX_LENGTH) {
      notification.showError(
        null,
        t('order_msg_name_too_long', {
          defaultValue: 'Sipariş adı en fazla {{max}} karakter olabilir.',
          max: ORDER_LIMITS.ORDER_NAME_MAX_LENGTH,
        }),
      );
      return false;
    }
    return rename.mutateAsync(name).then(
      () => true,
      () => false,
    );
  };

  // These three reject on failure, so the form that called them stays open and shows the reason.
  const handleCancelOrder = async (payload) => {
    if (isSellerView || isProcessing) return;
    await cancel.mutateAsync(payload);
  };
  const handleRefundOrder = async (payload) => {
    if (isSellerView || isProcessing) return;
    await refund.mutateAsync(payload);
  };
  const handleShipOrder = async (payload) => {
    if (!isSellerView || isProcessing) return;
    await ship.mutateAsync(payload);
  };

  const handleSaveAddress = () => {
    if (!selectedShippingAddressId) {
      notification.showError(null, t('order_msg_address_required', 'Bir teslimat adresi seç.'));
      return;
    }
    saveAddress.mutate();
  };

  const handleSaveNotes = () => {
    if (orderNotes.length > ORDER_LIMITS.ORDER_NOTES_MAX_LENGTH) {
      notification.showError(
        null,
        t('order_msg_notes_too_long', {
          defaultValue: 'Sipariş notu en fazla {{max}} karakter olabilir.',
          max: ORDER_LIMITS.ORDER_NOTES_MAX_LENGTH,
        }),
      );
      return;
    }
    saveNotes.mutate();
  };

  return {
    flags: {
      isSavingName: rename.isPending,
      isProcessing,
      isSavingAddress: saveAddress.isPending,
      isSavingNotes: saveNotes.isPending,
    },
    actions: {
      handleSaveName,
      handleCancelOrder,
      handleRefundOrder,
      handleSaveAddress,
      handleSaveNotes,
      handleShipOrder,
    },
  };
};
