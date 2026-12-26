import { useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { ROUTES } from '../../common/constants/routes.js';

/** Returns a function that asks a signed-out user to sign in; the prompt is shown once until it is answered. */
export const useLoginPrompt = ({ onCancel } = {}) => {
  const { t } = useTranslation();
  const { addNotification } = useNotification();
  const navigate = useNavigate();
  const location = useLocation();
  const openRef = useRef(false);

  return useCallback(() => {
    if (openRef.current) return;
    openRef.current = true;
    addNotification({
      type: 'info',
      title: t('login_prompt_title', 'Giriş yapmanız gerekiyor'),
      message: t('login_prompt_body', 'Devam etmek için giriş yapın.'),
      autoClose: false,
      showCloseButton: false,
      actions: [
        {
          label: t('cancel', 'İptal'),
          primary: false,
          onClick: () => {
            openRef.current = false;
            onCancel?.();
          },
        },
        {
          label: t('login_prompt_action', 'Giriş yap'),
          primary: true,
          onClick: () => {
            openRef.current = false;
            navigate(ROUTES.LOGIN, { state: { from: location }, replace: true });
          },
        },
      ],
    });
  }, [addNotification, location, navigate, onCancel, t]);
};
