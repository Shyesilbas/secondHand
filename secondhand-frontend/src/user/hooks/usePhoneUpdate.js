import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../auth/AuthContext.jsx';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { userService } from '../services/userService.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';

export const usePhoneUpdate = () => {
  const { t } = useTranslation();
  const { updateUser } = useAuth();
  const notification = useNotification();
  const [isUpdating, setIsUpdating] = useState(false);

  const updatePhone = async (phoneFormData) => {
    const cleanPhone = phoneFormData.newPhone.replace(/\D/g, '');

    if (!phoneFormData.newPhone.trim()) {
      notification.showError(null, t('phone_required', 'Telefon numarası girin.'));
      return false;
    }

    if (cleanPhone.length !== 11) {
      notification.showError(null, t('phone_eleven_digits', 'Telefon numarası 11 haneli olmalıdır.'));
      return false;
    }

    setIsUpdating(true);
    try {
      await userService.updatePhone({
        newPhone: cleanPhone,
        password: phoneFormData.password,
      });

      updateUser({ phoneNumber: cleanPhone });
      notification.showSuccess(null, t('phone_updated', 'Telefon numaranız güncellendi.'));
      return true;
    } catch (error) {
      notification.showError(
        null,
        getErrorMessage(error, t('phone_update_failed', 'Telefon numarası güncellenemedi. Lütfen tekrar deneyin.')),
      );
      return false;
    } finally {
      setIsUpdating(false);
    }
  };

  return {
    updatePhone,
    isUpdating,
  };
};
