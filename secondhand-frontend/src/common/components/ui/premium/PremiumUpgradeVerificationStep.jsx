import { useTranslation } from 'react-i18next';
import OtpDigitInputGroup from '../../../../payments/components/verification/OtpDigitInputGroup.jsx';
import OtpSuggestionBanner from '../../../../payments/components/verification/OtpSuggestionBanner.jsx';
import { OTP_CODE_LENGTH } from '../../../constants/otp.js';
import { formatCurrency } from '../../../formatters.js';

const PremiumUpgradeVerificationStep = ({
  otpTtlActive,
  otpTtlExpired,
  otpTtlFormatted,
  walletBalance,
  premiumPrice,
  suggestedFromInbox,
  suggestedEmail,
  verificationCode,
  onChangeCode,
  loading
}) => {
  const { t } = useTranslation();

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-bold tracking-tight text-text-primary">{t('email_verification')}</h3>
        <p className="mt-1 text-sm text-text-secondary">
          {t(
            'enter_verification_code_sent_to_email',
            'E-postanıza gönderilen 6 haneli kodu girerek ödemeyi tamamlayın.',
            { length: OTP_CODE_LENGTH }
          )}
        </p>
        {otpTtlActive && (
          <p
            className={`mt-1 text-sm tabular-nums ${
              otpTtlExpired ? 'text-status-warning-text' : 'text-text-tertiary'
            }`}
          >
            {otpTtlExpired
              ? t('code_expired_request_new')
              : `${t('validity_label')}: ${otpTtlFormatted}`}
          </p>
        )}
      </div>

      <div className="flex items-center justify-between gap-4 rounded-lg bg-background-tertiary px-5 py-4">
        <div>
          <p className="text-base font-semibold text-text-primary">{t('premium_membership')}</p>
          <p className="text-sm tabular-nums text-text-secondary">
            {t('my_ewallet')}: {formatCurrency(Number(walletBalance || 0), 'TRY')}
          </p>
        </div>
        <span className="text-2xl font-bold tracking-tight tabular-nums text-text-primary">
          {premiumPrice != null ? formatCurrency(premiumPrice, 'TRY') : '—'}
        </span>
      </div>

      {suggestedFromInbox && (
        <OtpSuggestionBanner
          suggestedCode={suggestedFromInbox}
          sourceEmail={suggestedEmail}
          onApply={onChangeCode}
        />
      )}

      <OtpDigitInputGroup
        value={verificationCode}
        onChange={onChangeCode}
        dataSlotPrefix="premium-otp"
        disabled={loading || otpTtlExpired}
      />
    </div>
  );
};

export default PremiumUpgradeVerificationStep;
