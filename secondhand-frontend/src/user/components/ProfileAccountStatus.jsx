import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AlertCircle, Check, ChevronRight, CircleHelp, Clock } from 'lucide-react';
import { USER_ACCOUNT_STATUSES } from '../userConstants.js';
import { ROUTES } from '../../common/constants/routes.js';
import { buttonClasses } from '../../common/components/ui/Button.jsx';
import { SwitchRow } from '../../common/components/forms/FormPrimitives.jsx';
import { useUserSettings, useUpdateUserSettings } from '../hooks/useBlocking.js';

const STATUS = {
  success: { icon: Check, className: 'text-status-success-text' },
  warning: { icon: Clock, className: 'text-status-warning-text' },
  error: { icon: AlertCircle, className: 'text-status-error-text' },
  neutral: { icon: CircleHelp, className: 'text-text-tertiary' },
};

const StatusText = ({ variant, children }) => {
  const { icon: Icon, className } = STATUS[variant];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold ${className}`}>
      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
      {children}
    </span>
  );
};

const RowText = ({ title, description }) => (
  <span className="min-w-0 flex-1">
    <span className="block text-base font-semibold text-text-primary">{title}</span>
    <span className="mt-0.5 block text-sm text-text-tertiary">{description}</span>
  </span>
);

const LinkRow = ({ to, ...text }) => (
  <Link
    to={to}
    className="group flex items-center gap-5 rounded py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
  >
    <RowText {...text} />
    <ChevronRight
      className="h-5 w-5 shrink-0 text-text-tertiary group-hover:text-text-primary"
      strokeWidth={1.5}
      aria-hidden
    />
  </Link>
);

const ProfileAccountStatus = ({ user }) => {
  const { t } = useTranslation();
  const accountStatus = user?.accountStatus || 'ACTIVE';
  const isVerified = Boolean(user?.accountVerified);
  const { data: settings } = useUserSettings();
  const updateSettings = useUpdateUserSettings();
  const messagingOn = settings?.canSendMessage ?? user?.canSendMessage ?? true;

  const getStatusDetails = () => {
    switch (accountStatus) {
      case USER_ACCOUNT_STATUSES.ACTIVE:
        return {
          label: t('account_status_active', 'Aktif'),
          variant: 'success',
          description: t('account_active_desc', 'Hesabınız aktif ve kullanıma açık durumda.'),
        };
      case USER_ACCOUNT_STATUSES.SUSPENDED:
        return {
          label: t('account_status_suspended', 'Askıya Alındı'),
          variant: 'error',
          description: t('account_suspended_desc', 'Hesabınız askıya alınmıştır. Destek ekibiyle iletişime geçin.'),
        };
      case USER_ACCOUNT_STATUSES.PENDING:
        return {
          label: t('account_status_pending', 'İncelemede'),
          variant: 'warning',
          description: t('account_pending_desc', 'Hesabınız onay incelemesindedir.'),
        };
      default:
        return {
          label: t('account_status_unknown', 'Bilinmiyor'),
          variant: 'neutral',
          description: t('account_unknown_desc', 'Hesap durumu bilgisi bulunamadı.'),
        };
    }
  };

  const status = getStatusDetails();

  return (
    <div className="divide-y divide-border-light">
      <div className="flex items-center gap-5 py-4">
        <RowText title={t('account_status', 'Hesap Durumu')} description={status.description} />
        <StatusText variant={status.variant}>{status.label}</StatusText>
      </div>

      <div className="flex items-center gap-5 py-4">
        <RowText
          title={t('email_verification', 'E-posta Doğrulaması')}
          description={
            isVerified
              ? user?.email
              : t('email_unverified_desc', 'Tüm özellikleri kullanabilmek için e-postanızı doğrulayın.')
          }
        />
        {isVerified ? (
          <StatusText variant="success">{t('verified', 'Doğrulanmış')}</StatusText>
        ) : (
          <Link to={ROUTES.VERIFY_ACCOUNT} className={`${buttonClasses('primary', 'md')} shrink-0`}>
            {t('verify', 'Doğrula')}
          </Link>
        )}
      </div>

      <SwitchRow
        name="canSendMessage"
        checked={messagingOn}
        disabled={updateSettings.isPending}
        onChange={(canSendMessage) => updateSettings.mutate({ canSendMessage })}
        label={t('messaging_preference', 'Mesaj al')}
        description={t(
          'messaging_preference_desc',
          'Kapatırsan kimse sana doğrudan yazamaz ve yeni ilanlarında mesajlaşma kapalı başlar.',
        )}
      />

      <LinkRow
        to={ROUTES.CHANGE_PASSWORD}
        title={t('change_password', 'Şifre Değiştir')}
        description={t('update_your_password', 'Hesap şifreni güncelle.')}
      />
      <LinkRow
        to={ROUTES.SECURITY}
        title={t('security_hub', 'Güvenlik hareketleri')}
        description={t('manage_sessions', 'Girişlerini, oturumlarını ve güvenlik olaylarını gör.')}
      />
    </div>
  );
};

export default ProfileAccountStatus;
