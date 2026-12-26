import { useCallback, useState } from 'react';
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
  const [isSavingName, setIsSavingName] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSavingAddress, setIsSavingAddress] = useState(false);
  const [isSavingNotes, setIsSavingNotes] = useState(false);

  /** Resolves true when the name was saved, so the caller can close its input. */
  const handleSaveName = useCallback(
    async (name) => {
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
      setIsSavingName(true);
      try {
        await orderService.updateOrderName(selectedOrder.id, name);
        notification.showSuccess(null, t('order_msg_name_updated', 'Sipariş adı güncellendi.'));
        if (onChanged) onChanged();
        return true;
      } catch (error) {
        notification.showError(
          null,
          getErrorMessage(error, t('order_msg_update_name_failed', 'Sipariş adı güncellenemedi.')),
        );
        return false;
      } finally {
        setIsSavingName(false);
      }
    },
    [isSellerView, notification, onChanged, selectedOrder?.id, t],
  );

  const handleCancelOrder = useCallback(
    async (payload) => {
      if (isSellerView || isProcessing) return;
      setIsProcessing(true);
      try {
        await orderService.cancelOrder(selectedOrder.id, payload);
        notification.showSuccess(null, t('order_msg_cancelled', 'Sipariş iptal edildi.'));
        if (onChanged) onChanged();
      } catch (error) {
        notification.showError(
          null,
          getErrorMessage(error, t('order_msg_cancel_order_failed', 'Sipariş iptal edilemedi.')),
        );
        throw error;
      } finally {
        setIsProcessing(false);
      }
    },
    [isProcessing, isSellerView, notification, onChanged, selectedOrder?.id, t],
  );

  const handleRefundOrder = useCallback(
    async (payload) => {
      if (isSellerView || isProcessing) return;
      setIsProcessing(true);
      try {
        await orderService.refundOrder(selectedOrder.id, payload);
        notification.showSuccess(null, t('order_msg_refund_requested', 'İade talebiniz alındı.'));
        if (onChanged) onChanged();
      } catch (error) {
        notification.showError(
          null,
          getErrorMessage(error, t('order_msg_request_refund_failed', 'İade talebi oluşturulamadı.')),
        );
        throw error;
      } finally {
        setIsProcessing(false);
      }
    },
    [isProcessing, isSellerView, notification, onChanged, selectedOrder?.id, t],
  );

  const handleSaveAddress = useCallback(async () => {
    if (!selectedShippingAddressId) {
      notification.showError(null, t('order_msg_address_required', 'Bir teslimat adresi seçin.'));
      return;
    }
    setIsSavingAddress(true);
    try {
      await orderService.updateOrderAddress(selectedOrder.id, selectedShippingAddressId, selectedBillingAddressId);
      setIsEditingAddress(false);
      notification.showSuccess(null, t('order_msg_address_updated', 'Sipariş adresi güncellendi.'));
      if (onChanged) onChanged();
    } catch (error) {
      notification.showError(
        null,
        getErrorMessage(error, t('order_msg_update_address_failed', 'Adres güncellenemedi.')),
      );
    } finally {
      setIsSavingAddress(false);
    }
  }, [
    notification,
    onChanged,
    selectedBillingAddressId,
    selectedOrder?.id,
    selectedShippingAddressId,
    setIsEditingAddress,
    t,
  ]);

  const handleSaveNotes = useCallback(async () => {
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
    setIsSavingNotes(true);
    try {
      await orderService.updateOrderNotes(selectedOrder.id, orderNotes);
      setIsEditingNotes(false);
      notification.showSuccess(null, t('order_msg_notes_updated', 'Sipariş notu güncellendi.'));
      if (onChanged) onChanged();
    } catch (error) {
      notification.showError(
        null,
        getErrorMessage(error, t('order_msg_update_notes_failed', 'Sipariş notu güncellenemedi.')),
      );
    } finally {
      setIsSavingNotes(false);
    }
  }, [orderNotes, notification, onChanged, selectedOrder?.id, setIsEditingNotes, t]);

  const handleShipOrder = useCallback(
    async (payload) => {
      if (!isSellerView || isProcessing) return;
      setIsProcessing(true);
      try {
        await orderService.shipOrder(selectedOrder.id, payload);
        notification.showSuccess(null, t('order_msg_shipped', 'Sipariş kargoya verildi olarak işaretlendi.'));
        if (onChanged) onChanged();
      } catch (error) {
        notification.showError(
          null,
          getErrorMessage(error, t('order_msg_ship_failed', 'Sipariş kargoya verildi olarak işaretlenemedi.')),
        );
        throw error;
      } finally {
        setIsProcessing(false);
      }
    },
    [isProcessing, isSellerView, notification, onChanged, selectedOrder?.id, t],
  );

  return {
    flags: {
      isSavingName,
      isProcessing,
      isSavingAddress,
      isSavingNotes,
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
