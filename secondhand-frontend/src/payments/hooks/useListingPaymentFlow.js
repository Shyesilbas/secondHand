import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { paymentService } from '../services/paymentService.js';
import { orderService } from '../../order/services/orderService.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import {
  createListingFeePaymentRequest,
  PAYMENT_FLOW_DEFAULTS,
  PAYMENT_TRANSACTION_TYPES,
  PAYMENT_TYPES,
} from '../paymentSchema.js';
import { handleError } from '../../common/errorHandler.js';
import { listingService } from '../../listing/services/listingService.js';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { normalizeArrayResponse } from '../../common/utils/normalizeArrayResponse.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { SECOND_MS, MINUTE_MS } from '../../common/constants/time.js';

export const useAgreementsState = () => {
  const [acceptedAgreements, setAcceptedAgreements] = useState(new Set());
  const [requiredAgreementIds, setRequiredAgreementIds] = useState(new Set());

  const onAgreementToggle = useCallback((agreementId) => {
    setAcceptedAgreements((prev) => {
      const next = new Set(prev);
      if (next.has(agreementId)) {
        next.delete(agreementId);
      } else {
        next.add(agreementId);
      }
      return next;
    });
  }, []);

  const onRequiredAgreementsChange = useCallback((agreements) => {
    if (!Array.isArray(agreements)) {
      setRequiredAgreementIds(new Set());
      return;
    }

    const ids = agreements.map((a) => (typeof a === 'string' ? a : a?.agreementId)).filter(Boolean);

    setRequiredAgreementIds(new Set(ids));
  }, []);

  const areAllAgreementsAccepted = useCallback(() => {
    if (requiredAgreementIds.size === 0) return true;
    for (const id of requiredAgreementIds) {
      if (!acceptedAgreements.has(id)) return false;
    }
    return true;
  }, [acceptedAgreements, requiredAgreementIds]);

  const getAcceptedAgreementIds = useCallback(() => Array.from(acceptedAgreements), [acceptedAgreements]);

  return {
    acceptedAgreements,
    onAgreementToggle,
    onRequiredAgreementsChange,
    areAllAgreementsAccepted,
    getAcceptedAgreementIds,
  };
};

export const useDraftListings = () => {
  const { t } = useTranslation();
  const { user, isAuthenticated } = useAuthState();

  const queryFn = useCallback(async () => {
    const pageSize = PAYMENT_FLOW_DEFAULTS.DRAFT_LISTINGS_PAGE_SIZE;
    const maxPages = PAYMENT_FLOW_DEFAULTS.DRAFT_LISTINGS_MAX_PAGES;
    const merged = [];
    for (let page = 0; page < maxPages; page += 1) {
      const data = await listingService.getMyListingsByStatus('DRAFT', page, pageSize);
      const chunk = normalizeArrayResponse(data);
      merged.push(...chunk);
      const totalPages = data?.totalPages ?? 1;
      if (page >= totalPages - 1 || chunk.length < pageSize) break;
    }
    return merged;
  }, []);

  const {
    data: draftListings = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: QUERY_KEYS.listings.drafts(user?.id),
    queryFn,
    enabled: !!(isAuthenticated && user?.id),
    staleTime: 30 * SECOND_MS,
    gcTime: 10 * MINUTE_MS,
    retry: 1,
  });

  return {
    draftListings,
    isLoading,
    error: error ? getErrorMessage(error, t('payment_info_load_failed', 'Ödeme bilgisi yüklenemedi.')) : null,
    refetch,
  };
};

export const usePayListingFee = ({ selectedListing: initialSelectedListing, feeConfig, onSuccess }) => {
  const { t } = useTranslation();
  const [selectedListing, setSelectedListing] = useState(initialSelectedListing);
  const listingFeeIdempotencyKeyRef = useRef(null);
  const [paymentType, setPaymentType] = useState(PAYMENT_TYPES.EWALLET);
  const [verificationCode, setVerificationCode] = useState('');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [codeExpiryTime, setCodeExpiryTime] = useState(null);
  const { showSuccess, showError, showInfo } = useNotification();
  const queryClient = useQueryClient();

  const {
    acceptedAgreements,
    onAgreementToggle,
    onRequiredAgreementsChange,
    areAllAgreementsAccepted,
    getAcceptedAgreementIds,
  } = useAgreementsState();

  useEffect(() => {
    listingFeeIdempotencyKeyRef.current = null;
  }, [selectedListing?.id]);

  const handlePayment = async () => {
    if (!selectedListing) {
      showError(null, t('listing_fee_select_listing', 'Ücretini ödeyeceğin ilanı seç.'));
      return;
    }

    if (!feeConfig) {
      showError(null, t('listing_fee_missing', 'İlan veya ücret bilgisi yüklenemedi. Sayfayı yenileyip tekrar dene.'));
      return;
    }
    setShowConfirmModal(true);
  };

  const canPay = () => {
    if (selectedListing && feeConfig) return true;
    showError(null, t('listing_fee_missing', 'İlan veya ücret bilgisi yüklenemedi. Sayfayı yenileyip tekrar dene.'));
    return false;
  };

  const requestCode = () =>
    orderService.initiatePaymentVerification({
      transactionType: PAYMENT_TRANSACTION_TYPES.LISTING_CREATION,
      listingId: selectedListing.id,
    });

  const sendCode = useMutation({
    mutationFn: requestCode,
    onSuccess: (verification) => {
      showInfo(
        t('verification_required_title', 'Doğrulama gerekli'),
        t('verification_code_enter', 'E-postana gönderilen doğrulama kodunu gir.'),
      );
      setCodeExpiryTime(new Date(verification.expiresAt));
    },
    onError: (err) => handleError(err, showError),
  });

  const resendCode = useMutation({
    mutationFn: requestCode,
    onSuccess: (verification) => {
      showSuccess(null, t('verification_code_resent', 'E-postana yeni bir doğrulama kodu gönderildi.'));
      setVerificationCode('');
      setCodeExpiryTime(new Date(verification.expiresAt));
    },
    onError: (err) => handleError(err, showError),
  });

  const payFee = useMutation({
    mutationFn: () => {
      // Kept until the payment succeeds, so a retry after a lost answer cannot charge twice.
      if (!listingFeeIdempotencyKeyRef.current) {
        listingFeeIdempotencyKeyRef.current = `listing-fee-${globalThis.crypto.randomUUID()}`;
      }
      return paymentService.createListingFeePayment(
        createListingFeePaymentRequest({
          listingId: selectedListing.id,
          providerName: paymentType,
          verificationCode,
          agreementsAccepted: true,
          acceptedAgreementIds: getAcceptedAgreementIds(),
          idempotencyKey: listingFeeIdempotencyKeyRef.current,
        }),
      );
    },
    onSuccess: async () => {
      showSuccess(null, t('listing_fee_paid', 'İlan ücreti ödendi. İlanın yayınlanacak.'));
      listingFeeIdempotencyKeyRef.current = null;
      setSelectedListing(null);
      setVerificationCode('');
      setCodeExpiryTime(null);
      setShowConfirmModal(false);
      await Promise.all(
        [QUERY_KEYS.listings.all, QUERY_KEYS.ewallet.all, QUERY_KEYS.payments.all].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
      await onSuccess?.();
    },
    onError: (err) => handleError(err, showError),
  });

  const settle = (promise) =>
    promise.then(
      () => true,
      () => false,
    );
  /** Both resolve true on success. */
  const startVerification = async () => canPay() && settle(sendCode.mutateAsync());
  const verifyAndPay = async () => canPay() && settle(payFee.mutateAsync());

  const resendVerificationCode = () => {
    if (!selectedListing) {
      showError(null, t('listing_fee_select_listing', 'Ücretini ödeyeceğin ilanı seç.'));
      return;
    }
    resendCode.mutate();
  };

  return {
    selectedListing,
    setSelectedListing,
    paymentType,
    setPaymentType,
    isProcessingPayment: sendCode.isPending || payFee.isPending,
    verificationCode,
    setVerificationCode,
    codeExpiryTime,
    isResendingCode: resendCode.isPending,
    showConfirmModal,
    setShowConfirmModal,
    handlePayment,
    startVerification,
    verifyAndPay,
    resendVerificationCode,
    acceptedAgreements,
    agreementsAccepted: areAllAgreementsAccepted(),
    onAgreementToggle,
    onRequiredAgreementsChange,
  };
};
