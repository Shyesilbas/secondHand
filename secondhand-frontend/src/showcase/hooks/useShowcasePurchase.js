import { isActiveShowcase } from '../showcaseConstants.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { OTP_CODE_LENGTH, sanitizeOtpInput } from '../../common/constants/otp.js';
import { useEnums } from '../../common/hooks/useEnums.js';
import { usePlan } from '../../common/hooks/usePlan.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { EMAIL_TYPES } from '../../emails/emails.js';
import { useEWallet } from '../../ewallet/hooks/useEWallet.js';
import { useListingData } from '../../listing/hooks/useListingData.js';
import { orderService } from '../../order/services/orderService.js';
import { useEmails } from '../../payments/hooks/useEmails.js';
import { useAgreementsState } from '../../payments/hooks/useListingPaymentFlow.js';
import { useOtpSuggestedToast } from '../../payments/hooks/useOtpSuggestedToast.js';
import { useOtpValidityCountdown } from '../../payments/hooks/useOtpValidityCountdown.js';
import { findLatestOtpFromEmails } from '../../payments/utils/otp.js';
import { showcaseService } from '../services/showcaseService.js';
import { PRESET_DURATIONS } from '../showcaseDurations.js';
import { useShowcaseQuotes } from './queries.js';
import { useMyShowcases } from './useMyShowcases.js';

/** Buying or extending a showcase: duration and quote, wallet and agreements, e-mail code, payment. */
export const useShowcasePurchase = ({ isOpen, listingId, listingTitle, isExtension, showcaseId, initialDays }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { user } = useAuthState();
  const { plan, maxShowcaseSlots } = usePlan({ enabled: isOpen });
  const { showcases, isLoading: isCheckingLimit } = useMyShowcases(user?.id, { enabled: isOpen });
  const { eWallet, refreshWallet } = useEWallet({ enabled: isOpen });
  const { emails, fetchEmails } = useEmails();

  const [currentStep, setCurrentStep] = useState(1);
  const [days, setDays] = useState(initialDays);
  const [showSuccessNotification, setShowSuccessNotification] = useState(false);
  const [successSummary, setSuccessSummary] = useState(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [upgradeHint, setUpgradeHint] = useState('');

  const [error, setError] = useState(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [otpExpiresAtMs, setOtpExpiresAtMs] = useState(null);
  const [localEmails, setLocalEmails] = useState(null);

  const activeShowcaseCount = useMemo(
    () => (Array.isArray(showcases) ? showcases.filter(isActiveShowcase).length : 0),
    [showcases],
  );
  const limitExceeded = !isExtension && activeShowcaseCount >= maxShowcaseSlots;

  const { enums } = useEnums({ enabled: isOpen });
  const {
    acceptedAgreements,
    onAgreementToggle,
    onRequiredAgreementsChange,
    areAllAgreementsAccepted,
    getAcceptedAgreementIds,
  } = useAgreementsState();

  const { listing, isLoading: isListingLoading, error: listingError } = useListingData(listingId, isOpen);
  const attemptRef = useRef(null);
  const maxDays = enums?.showcasePricingConfig?.maxDays;
  const quoteDays = useMemo(() => [...PRESET_DURATIONS.map((opt) => opt.days), days], [days]);
  const {
    data: quotes,
    isError: isQuoteError,
    refetch: refetchQuotes,
  } = useShowcaseQuotes(quoteDays, { enabled: isOpen });
  const quoteByDays = useMemo(() => new Map((quotes || []).map((q) => [q.days, q])), [quotes]);
  const selectedQuote = quoteByDays.get(days) || null;

  useEffect(() => {
    if (isOpen) {
      attemptRef.current = null;
      setCurrentStep(1);
      setDays(initialDays || 7);
      setError(null);
      setVerificationCode('');
      setOtpExpiresAtMs(null);
      refreshWallet();
      refetchQuotes();
    }
  }, [isOpen, initialDays, refreshWallet, refetchQuotes]);

  const totalCost = selectedQuote?.totalCost ?? null;
  const hasEnoughBalance = selectedQuote?.sufficientBalance === true;

  const suggestedFromInbox = useMemo(
    () =>
      findLatestOtpFromEmails(localEmails || emails, {
        emailType: EMAIL_TYPES.PAYMENT_VERIFICATION,
        maxScan: 16,
      }),
    [emails, localEmails],
  );

  useOtpSuggestedToast({
    suggestedCode: suggestedFromInbox,
    enabled: currentStep === 3,
  });

  const otpTtlExpiresAt = currentStep === 3 ? otpExpiresAtMs : null;
  const {
    formatted: otpTtlFormatted,
    isExpired: otpTtlExpired,
    active: otpTtlActive,
  } = useOtpValidityCountdown(otpTtlExpiresAt);

  const otpFilled = sanitizeOtpInput(verificationCode, OTP_CODE_LENGTH).length === OTP_CODE_LENGTH;

  const clampDays = (val) => Math.max(1, maxDays ? Math.min(maxDays, val) : val);

  const handleDaysChange = (e) => {
    const val = parseInt(e.target.value, 10);
    setDays(Number.isNaN(val) ? 1 : clampDays(val));
  };

  const sendCode = useMutation({
    mutationFn: async () => {
      const startTime = Date.now() - 3000;
      const verification = await orderService.initiatePaymentVerification({
        transactionType: 'SHOWCASE_PAYMENT',
        listingId,
        days,
      });
      return { verification, fetchedEmails: await fetchEmails(startTime) };
    },
    onSuccess: ({ verification, fetchedEmails }) => {
      setLocalEmails(fetchedEmails);
      setVerificationCode('');
      setOtpExpiresAtMs(new Date(verification.expiresAt).getTime());
      setCurrentStep(3);
    },
    onError: (err) =>
      setError(getErrorMessage(err, t('verification_code_send_failed', 'Doğrulama kodu gönderilemedi. Tekrar dene.'))),
  });

  const pay = useMutation({
    mutationFn: (code) => {
      // Same key while the same purchase is retried, so a lost answer cannot charge twice.
      const purchase = `${showcaseId ?? 'new'}-${listingId}-${days}`;
      if (attemptRef.current?.purchase !== purchase) {
        attemptRef.current = { purchase, key: `showcase-${globalThis.crypto.randomUUID()}` };
      }
      const idempotencyKey = attemptRef.current.key;
      const agreementsAccepted = acceptedAgreements?.size > 0;
      const acceptedAgreementIds = getAcceptedAgreementIds ? getAcceptedAgreementIds() : [];
      if (isExtension && showcaseId) {
        return showcaseService.extendShowcase(showcaseId, {
          listingId,
          days,
          paymentType: 'EWALLET',
          providerName: 'EWALLET',
          verificationCode: code,
          agreementsAccepted,
          acceptedAgreementIds,
          idempotencyKey,
        });
      }
      return showcaseService.createShowcase(
        listingId,
        days,
        'EWALLET',
        code,
        agreementsAccepted,
        acceptedAgreementIds,
        idempotencyKey,
      );
    },
    onSuccess: () => {
      attemptRef.current = null;
      setVerificationCode('');
      setOtpExpiresAtMs(null);
      setSuccessSummary({ title: listing?.title || listingTitle, days, pricePaid: totalCost });
      setShowSuccessNotification(true);
    },
    // Also after an error: the payment may have gone through although its answer was lost.
    onSettled: () =>
      [QUERY_KEYS.showcases.all, QUERY_KEYS.listings.all, QUERY_KEYS.ewallet.all, QUERY_KEYS.payments.all].forEach(
        (queryKey) => queryClient.invalidateQueries({ queryKey }),
      ),
    onError: (err) => {
      if (
        err.response?.data?.error === 'SHOWCASE_SLOT_LIMIT_EXCEEDED' ||
        err.errorCode === 'SHOWCASE_SLOT_LIMIT_EXCEEDED'
      ) {
        setShowUpgradeModal(true);
        setUpgradeHint(t('showcase_slot_limit_reached', 'Vitrin hakkının tamamını kullandın.'));
        return;
      }
      setError(getErrorMessage(err, t('payment_failed', 'Ödeme tamamlanamadı.')));
    },
  });

  const loading = sendCode.isPending || pay.isPending;

  const handleRequestVerificationCode = () => {
    if (!hasEnoughBalance) {
      setError(t('insufficient_ewallet_balance', 'E-Cüzdan bakiyen bu işlem için yetersiz.'));
      return;
    }
    setError(null);
    sendCode.mutate();
  };

  const handleFinalizePayment = () => {
    const code = sanitizeOtpInput(verificationCode, OTP_CODE_LENGTH);
    if (otpTtlExpired) {
      setError(t('verification_code_expired', 'Doğrulama kodunun süresi doldu. Yeni kod göndererek tekrar dene.'));
      return;
    }
    if (code.length !== OTP_CODE_LENGTH) {
      setError(t('enter_full_verification_code', '6 haneli doğrulama kodunu eksiksiz gir.'));
      return;
    }
    setError(null);
    pay.mutate(code);
  };

  const backTo = (step) => {
    setError(null);
    setCurrentStep(step);
  };

  const closeSuccess = () => {
    setShowSuccessNotification(false);
    setSuccessSummary(null);
  };

  const askForUpgrade = (hint) => {
    setUpgradeHint(hint);
    setShowUpgradeModal(true);
  };

  return {
    plan,
    maxShowcaseSlots,
    activeShowcaseCount,
    limitExceeded,
    isLoading: isCheckingLimit || isListingLoading,
    listing,
    listingError,
    pricing: enums?.showcasePricingConfig,
    eWallet,
    currentStep,
    setCurrentStep,
    backTo,
    days,
    setDays,
    clampDays,
    maxDays,
    handleDaysChange,
    quoteByDays,
    selectedQuote,
    isQuoteError,
    totalCost,
    hasEnoughBalance,
    acceptedAgreements,
    onAgreementToggle,
    onRequiredAgreementsChange,
    areAllAgreementsAccepted,
    loading,
    error,
    verificationCode,
    setVerificationCode,
    suggestedFromInbox,
    otpFilled,
    otpTtlActive,
    otpTtlExpired,
    otpTtlFormatted,
    handleRequestVerificationCode,
    handleFinalizePayment,
    showSuccessNotification,
    successSummary,
    closeSuccess,
    showUpgradeModal,
    upgradeHint,
    askForUpgrade,
    closeUpgrade: () => setShowUpgradeModal(false),
  };
};
