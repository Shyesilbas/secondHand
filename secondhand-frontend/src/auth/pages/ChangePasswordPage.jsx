import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { passwordService } from '../services/passwordService.js';
import { ROUTES } from '../../common/constants/routes.js';
import { useAuth } from '../AuthContext.jsx';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { ChangePasswordRequestDTO } from '../auth.js';
import Button from '../../common/components/ui/Button.jsx';
import Alert from '../../common/components/ui/Alert.jsx';
import { AuthCard, AuthHeader, PasswordField, PasswordRules } from '../components/AuthPrimitives.jsx';
import { getPasswordError } from '../utils/passwordRules.js';

const ChangePasswordPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const notification = useNotification();
  const { logout } = useAuth();
  const [formData, setFormData] = useState({ ...ChangePasswordRequestDTO });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
    if (submitError) setSubmitError('');
  };

  const validate = () => {
    const next = {};
    if (!formData.currentPassword) next.currentPassword = t('auth_current_password_required', 'Mevcut şifreni gir.');
    const passwordError = getPasswordError(formData.newPassword);
    if (passwordError) next.newPassword = passwordError;
    else if (formData.newPassword === formData.currentPassword)
      next.newPassword = t('auth_password_same', 'Yeni şifre mevcut şifrenden farklı olmalı.');
    if (!formData.confirmPassword)
      next.confirmPassword = t('auth_password_repeat_required', 'Yeni şifreni tekrar gir.');
    else if (formData.newPassword !== formData.confirmPassword)
      next.confirmPassword = t('auth_password_mismatch', 'Şifreler eşleşmiyor.');
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const changePassword = useMutation({
    gcTime: 0,
    mutationFn: () =>
      passwordService.changePassword({
        currentPassword: formData.currentPassword,
        newPassword: formData.newPassword,
      }),
    onSuccess: async () => {
      notification.showSuccess(
        t('auth_password_changed_title', 'Şifren güncellendi'),
        t('auth_password_changed_text', 'Tüm cihazlarda oturumun kapatıldı. Yeni şifrenle tekrar giriş yap.'),
      );
      // The server ended every session, this one included.
      await logout();
      navigate(ROUTES.LOGIN, { replace: true });
    },
    onError: (error) =>
      setSubmitError(getErrorMessage(error, t('auth_password_change_failed', 'Şifre değiştirilemedi. Tekrar dene.'))),
  });
  const isLoading = changePassword.isPending;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isLoading || !validate()) return;
    changePassword.mutate();
  };

  return (
    <AuthCard>
      <AuthHeader
        title={t('auth_change_password_title', 'Şifreni değiştir')}
        subtitle={t('auth_change_password_subtitle', 'Güvenliğin için mevcut şifreni de soruyoruz.')}
      />

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {submitError && <Alert type="error" message={submitError} />}
        <PasswordField
          label={t('auth_current_password', 'Mevcut şifre')}
          name="currentPassword"
          value={formData.currentPassword}
          onChange={handleChange}
          error={errors.currentPassword}
          autoComplete="current-password"
          autoFocus
        />
        <div>
          <PasswordField
            label={t('auth_new_password', 'Yeni şifre')}
            name="newPassword"
            value={formData.newPassword}
            onChange={handleChange}
            error={errors.newPassword}
            autoComplete="new-password"
          />
          <div className="mt-2">
            <PasswordRules password={formData.newPassword} />
          </div>
        </div>
        <PasswordField
          label={t('auth_new_password_repeat', 'Yeni şifre tekrar')}
          name="confirmPassword"
          value={formData.confirmPassword}
          onChange={handleChange}
          error={errors.confirmPassword}
          autoComplete="new-password"
        />

        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row">
          <Link
            to={ROUTES.PROFILE}
            className="inline-flex h-10 items-center justify-center rounded px-4 text-sm font-medium text-text-secondary transition-colors duration-150 hover:bg-background-secondary hover:text-text-primary focus-ring"
          >
            {t('cancel', 'İptal')}
          </Link>
          <Button type="submit" className="flex-1" disabled={isLoading}>
            {isLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden strokeWidth={1.5} />}
            {isLoading ? t('auth_saving', 'Kaydediliyor…') : t('auth_save_password', 'Şifreyi güncelle')}
          </Button>
        </div>
      </form>
    </AuthCard>
  );
};

export default ChangePasswordPage;
