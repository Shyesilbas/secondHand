import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Modal, Skeleton } from '../../common/components/ui/index.js';
import { EMAIL_TYPES } from '../../emails/emails.js';
import { OTP_CODE_LENGTH, VERIFICATION_STEPS, PAYMENT_TYPES } from '../paymentSchema.js';
import { formatPaymentAmount } from '../utils/formatPaymentAmount.js';
import { sanitizeOtpInput, findLatestOtpFromEmails } from '../utils/otp.js';
import OtpDigitInputGroup from './verification/OtpDigitInputGroup.jsx';
import OtpSuggestionBanner from './verification/OtpSuggestionBanner.jsx';
import { useOtpSuggestedToast } from '../hooks/useOtpSuggestedToast.js';
import { useOtpValidityCountdown } from '../hooks/useOtpValidityCountdown.js';
import { logger } from '../../common/utils/logger.js';

const toNumber = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const PaymentMethodsLoading = () => {
  const { t } = useTranslation();
  return <Skeleton className="h-16 w-full" aria-label={t('loading')} />;
};

// Coverage comes from the backend fee quote (`sufficientBalance`); the balance is shown, never compared here.
const EWalletPaymentMethod = ({ eWallet, feeQuote }) => {
  const { t } = useTranslation();
  if (!eWallet) {
    return (
      <div className="text-sm">
        <p className="mb-2 text-sm font-semibold text-text-primary">{t('ewallet_not_found')}</p>
        <p className="text-sm text-text-tertiary ">{t('you_need_to_create_an_ewallet_first_to_u')}</p>
      </div>
    );
  }
  const balance = toNumber(eWallet?.balance);
  const hasSufficientBalance = feeQuote?.sufficientBalance === true;

  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-base font-semibold text-text-primary">{t('ewallet')}</p>
        <p className="text-sm text-text-tertiary">{t('digital_wallet')}</p>
      </div>
      <div className="text-right">
        <p className="text-base font-bold tabular-nums text-text-primary">{formatPaymentAmount(balance)}</p>
        <p className={`text-sm ${hasSufficientBalance ? 'text-text-secondary' : 'text-status-warning-text'}`}>
          {hasSufficientBalance ? t('sufficient_balance') : t('insufficient_balance')}
        </p>
      </div>
    </div>
  );
};

const PaymentMethodDetails = ({ isLoadingPaymentMethods, eWallet, feeQuote }) => {
  if (isLoadingPaymentMethods) {
    return <PaymentMethodsLoading />;
  }
  return <EWalletPaymentMethod eWallet={eWallet} feeQuote={feeQuote} />;
};

const canProceedWithPaymentMethod = ({ isLoadingPaymentMethods, eWallet, feeQuote }) => {
  if (isLoadingPaymentMethods) return false;
  return !!eWallet && feeQuote?.sufficientBalance === true;
};

const PaymentVerificationModal = ({
  isOpen,
  selectedListing,
  feeConfig,
  feeQuote,
  paymentType = PAYMENT_TYPES.EWALLET,
  paymentMethods,
  isLoadingPaymentMethods,
  eWallet,
  onStartVerification,
  onVerifyAndPay,
  onCancel,
  isProcessing,
  verificationCode,
  onChangeVerificationCode,
  codeExpiryTime,
  onResendCode,
  isResendingCode,
  emails,
  onFetchEmails,
  onClearEmails,
  onNavigateToPaymentMethods,
}) => {
  const { t } = useTranslation();
  const [step, setStep] = useState(VERIFICATION_STEPS.REVIEW);

  useEffect(() => {
    if (!isOpen) return;
    setStep(VERIFICATION_STEPS.REVIEW);
  }, [isOpen]);

  const suggestedFromInbox = useMemo(
    () =>
      findLatestOtpFromEmails(emails, {
        emailType: EMAIL_TYPES.PAYMENT_VERIFICATION,
        maxScan: 16,
      }),
    [emails],
  );

  const otpExpiresAtMsVerify = useMemo(() => {
    if (step !== VERIFICATION_STEPS.VERIFY || !codeExpiryTime) return null;
    const tVal = codeExpiryTime instanceof Date ? codeExpiryTime.getTime() : new Date(codeExpiryTime).getTime();
    return Number.isFinite(tVal) ? tVal : null;
  }, [step, codeExpiryTime]);

  const {
    formatted: otpTtlFormatted,
    isExpired: otpTtlExpired,
    active: otpTtlActive,
  } = useOtpValidityCountdown(otpExpiresAtMsVerify);

  useOtpSuggestedToast({
    suggestedCode: suggestedFromInbox,
    enabled: Boolean(isOpen && step === VERIFICATION_STEPS.VERIFY),
  });

  useEffect(() => {
    if (isOpen && step === VERIFICATION_STEPS.VERIFY && !suggestedFromInbox) {
      onFetchEmails?.().catch(() => {});
      let count = 0;
      const interval = setInterval(async () => {
        if (count >= 6 || suggestedFromInbox) {
          clearInterval(interval);
          return;
        }
        count++;
        try {
          await onFetchEmails?.();
        } catch (err) {
          logger.debug('Polling verification emails failed:', err);
        }
      }, 2000);
      return () => clearInterval(interval);
    }
  }, [isOpen, step, suggestedFromInbox, onFetchEmails]);

  const canStartPayment = canProceedWithPaymentMethod({
    isLoadingPaymentMethods,
    eWallet,
    feeQuote,
  });

  const handleClose = () => {
    onClearEmails?.();
    onCancel?.();
  };

  const handleStart = async () => {
    const startTime = Date.now() - 3000;
    const ok = await onStartVerification?.();
    if (!ok) return;
    setStep(VERIFICATION_STEPS.VERIFY);
    try {
      await onFetchEmails?.(startTime);
    } catch (err) {
      logger.debug('Fetch emails on start failed:', err);
    }
  };

  const handleVerify = async () => {
    const ok = await onVerifyAndPay?.();
    if (!ok) return;
    onClearEmails?.();
  };

  const handleResend = async () => {
    const startTime = Date.now() - 3000;
    await onResendCode?.();
    try {
      await onFetchEmails?.(startTime);
    } catch (err) {
      logger.debug('Fetch emails on resend failed:', err);
    }
  };

  const isReview = step === VERIFICATION_STEPS.REVIEW;
  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={isReview ? t('payment_confirmation', 'Ödeme onayı') : t('verify_security_code', 'Güvenlik kodunu doğrula')}
      description={
        isReview
          ? t('review_payment_details', 'Başlatmadan önce ödeme ayrıntılarını kontrol et')
          : t('enter_code_sent_to_email', 'E-postana gönderilen kodu gir')
      }
      size="md"
      footer={
        <>
          <Button variant="soft" onClick={handleClose}>
            {t('cancel')}
          </Button>
          {isReview ? (
            <Button onClick={handleStart} disabled={!canStartPayment || isProcessing}>
              {isProcessing ? t('processing', 'İşleniyor…') : t('confirm_and_proceed', 'Onayla ve devam et')}
            </Button>
          ) : (
            <Button
              onClick={handleVerify}
              disabled={isProcessing || (verificationCode || '').length !== OTP_CODE_LENGTH || otpTtlExpired}
            >
              {isProcessing ? t('verifying', 'Doğrulanıyor…') : t('verify_and_pay_fee', 'Doğrula ve ücreti öde')}
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-6">
        <dl className="flex items-end justify-between gap-4 rounded-lg bg-background-tertiary px-5 py-4">
          <div className="min-w-0">
            <dt className="text-sm text-text-secondary">{t('listing')}</dt>
            <dd className="mt-0.5 truncate text-base font-semibold text-text-primary">{selectedListing?.title}</dd>
          </div>
          <div className="shrink-0 text-right">
            <dt className="text-sm text-text-secondary">{t('amount')}</dt>
            <dd className="mt-0.5 text-2xl font-bold tracking-tight tabular-nums text-text-primary">
              {feeConfig ? formatPaymentAmount(feeConfig.totalCreationFee) : ''}
            </dd>
          </div>
        </dl>

        {isReview ? (
          <div className="space-y-3">
            <p className="text-base font-bold tracking-tight text-text-primary">{t('payment_method')}</p>
            <PaymentMethodDetails
              paymentType={paymentType}
              paymentMethods={paymentMethods}
              isLoadingPaymentMethods={isLoadingPaymentMethods}
              eWallet={eWallet}
              feeQuote={feeQuote}
              onNavigateToPaymentMethods={onNavigateToPaymentMethods}
            />
          </div>
        ) : (
          <div className="space-y-4">
            {suggestedFromInbox && (
              <OtpSuggestionBanner suggestedCode={suggestedFromInbox} onApply={onChangeVerificationCode} />
            )}
            <div className="space-y-3">
              <p className="text-base font-bold tracking-tight text-text-primary">{t('verification_code')}</p>
              <OtpDigitInputGroup
                value={verificationCode}
                onChange={(v) => onChangeVerificationCode?.(sanitizeOtpInput(v, OTP_CODE_LENGTH))}
                dataSlotPrefix="listing-fee-otp"
                disabled={!!isProcessing || otpTtlExpired}
              />
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={isResendingCode}
                  className="text-sm font-semibold rounded-sm text-text-link transition-colors duration-150 hover:text-text-linkHover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus disabled:opacity-50"
                >
                  {isResendingCode
                    ? t('sending_code', 'Kod Gönderiliyor…')
                    : t('resend_verification_code', 'Kodu tekrar gönder')}
                </button>
                {otpTtlActive && (
                  <span
                    className={`text-sm tabular-nums ${otpTtlExpired ? 'text-status-warning-text' : 'text-text-tertiary'}`}
                  >
                    {otpTtlExpired ? (
                      t('code_expired', 'Kodun süresi doldu')
                    ) : (
                      <>
                        {t('expires_in')}: {otpTtlFormatted}
                      </>
                    )}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};

export default PaymentVerificationModal;
