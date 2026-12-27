import { useTranslation } from 'react-i18next';
import { ArrowLeft, RotateCw } from 'lucide-react';
import { Button } from '../../../common/components/ui/index.js';
import { OTP_CODE_LENGTH } from '../../../common/constants/otp.js';
import { formatCurrency } from '../../../common/formatters.js';
import OtpDigitInputGroup from '../../../payments/components/verification/OtpDigitInputGroup.jsx';
import OtpSuggestionBanner from '../../../payments/components/verification/OtpSuggestionBanner.jsx';

/** Step 3: the code sent by e-mail. */
export const CodeStep = ({ purchase, title }) => {
  const { t } = useTranslation();
  const {
    days,
    totalCost,
    otpTtlActive,
    otpTtlFormatted,
    handleRequestVerificationCode,
    loading,
    verificationCode,
    setVerificationCode,
    error,
    suggestedFromInbox,
  } = purchase;
  return (
    <div className="space-y-6">
      {/* Compact Transaction Summary Bar */}
      <div className="flex items-center justify-between gap-4 rounded-lg bg-background-tertiary px-5 py-4 text-sm">
        <span className="truncate font-semibold text-text-primary">
          {title} ·{' '}
          <span className="tabular-nums text-text-secondary">
            {days} {t('showcase_days', 'Gün Vitrin')}
          </span>
        </span>
        <span className="shrink-0 text-xl font-bold tracking-tight tabular-nums text-text-primary">
          {formatCurrency(totalCost, 'TRY')}
        </span>
      </div>

      <div className="py-1 text-center">
        <h3 className="text-xl font-semibold tracking-tight text-text-primary">
          {t('security_verification_code', 'Güvenlik Doğrulama Kodu')}
        </h3>
        <p className="mx-auto mt-1 max-w-sm text-sm text-text-secondary">
          {t(
            'enter_6_digit_code_to_complete_payment',
            'Ödemeyi tamamlamak için e-posta adresine gönderilen 6 haneli doğrulama kodunu gir.',
          )}
        </p>

        <div className="mt-2.5 flex items-center justify-center gap-3 text-sm">
          {otpTtlActive && (
            <span className="tabular-nums text-text-secondary">
              <span>
                {t('time_remaining_label', 'Kalan Süre')}: {otpTtlFormatted}
              </span>
            </span>
          )}
          <button
            type="button"
            onClick={handleRequestVerificationCode}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-sm font-semibold text-text-link transition-colors duration-150 hover:text-text-linkHover focus-ring disabled:opacity-50"
          >
            <RotateCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden />
            <span>{t('send_new_code', 'Yeni Kod Gönder')}</span>
          </button>
        </div>
      </div>

      <div>
        <OtpDigitInputGroup
          length={OTP_CODE_LENGTH}
          value={verificationCode}
          onChange={setVerificationCode}
          disabled={loading}
          error={error}
          label={t('verification_code', 'Doğrulama kodu')}
          onComplete={() => {}}
        />
      </div>

      {suggestedFromInbox && (
        <div className="mx-auto max-w-sm">
          <OtpSuggestionBanner suggestedCode={suggestedFromInbox} onApply={setVerificationCode} />
        </div>
      )}
    </div>
  );
};

/** Back, or pay. */
export const CodeStepFooter = ({ purchase }) => {
  const { t } = useTranslation();
  const { backTo, loading, handleFinalizePayment, otpFilled, otpTtlExpired, totalCost } = purchase;
  return (
    <>
      <Button variant="soft" className="sm:mr-auto" onClick={() => backTo(2)} disabled={loading}>
        <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden />
        <span>{t('back', 'Geri')}</span>
      </Button>
      <Button onClick={handleFinalizePayment} disabled={loading || !otpFilled || otpTtlExpired}>
        <span>
          {loading
            ? t('payment_processing', 'Ödeme Tamamlanıyor…')
            : t('confirm_payment_with_amount', 'Ödemeyi Onayla ({{amount}})', {
                amount: formatCurrency(totalCost, 'TRY'),
              })}
        </span>
      </Button>
    </>
  );
};
