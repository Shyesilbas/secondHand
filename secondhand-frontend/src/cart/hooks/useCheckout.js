import { useState, useEffect, useMemo, useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { orderService } from '../../order/services/orderService.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { useOrderRefresh } from '../../order/hooks/useOrderRefresh.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { useEWallet } from '../../ewallet/hooks/useEWallet.js';
import useAddresses from '../../user/hooks/useAddresses.js';
import { useEmails } from '../../payments/hooks/useEmails.js';
import { useAgreementsState } from '../../payments/hooks/useListingPaymentFlow.js';
import logger from '../../common/utils/logger.js';
import { ROUTES } from '../../common/constants/routes.js';
import { CART_CHECKOUT_DEFAULTS, CART_PAYMENT_TYPES } from '../cartConstants.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';

// shipping = { feePerOrder, orderCount }: the flat cargo fee is charged once per seller order that is below the free-shipping threshold, cargo delivery only.
export const useCheckout = (cartCount, calculateGoodsTotal, resetCartState, couponCode, offerId, shipping = {}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { showError, showSuccess } = useNotification();
  const queryClient = useQueryClient();
  const refreshOrders = useOrderRefresh();

  const { addresses } = useAddresses();
  const { eWallet } = useEWallet();
  const { emails, fetchEmails } = useEmails();

  const [selectedShippingAddressId, setSelectedShippingAddressId] = useState(null);
  const [selectedBillingAddressId, setSelectedBillingAddressId] = useState(null);

  const [selectedPaymentType, setSelectedPaymentType] = useState(CART_PAYMENT_TYPES.EWALLET);

  const [paymentVerificationCode, setPaymentVerificationCode] = useState('');
  const [paymentVerificationExpiresAtMs, setPaymentVerificationExpiresAtMs] = useState(null);
  const [notes, setNotes] = useState('');
  const [orderName, setOrderName] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState('CARGO');
  const shippingFee =
    deliveryMethod === 'SAFE_MEETUP' ? 0 : (Number(shipping.feePerOrder) || 0) * (Number(shipping.orderCount) || 0);
  // Goods total from the pricing preview plus the cargo fee; null until the preview loads.
  const calculateTotal = useCallback(() => {
    const goods = calculateGoodsTotal();
    return goods == null ? null : goods + shippingFee;
  }, [calculateGoodsTotal, shippingFee]);
  const [meetupLocation, setMeetupLocation] = useState('');

  useEffect(() => {
    if (Array.isArray(addresses) && addresses.length > 0) {
      if (!selectedShippingAddressId) {
        const mainAddress = addresses.find((a) => a.mainAddress) || addresses[0];
        if (mainAddress) {
          setSelectedShippingAddressId(mainAddress.id);
          setSelectedBillingAddressId(mainAddress.id);
        }
      }
    }
  }, [addresses, selectedShippingAddressId]);

  const findAddressById = (id) => {
    if (!id || !Array.isArray(addresses)) return null;
    return addresses.find((address) => String(address.id) === String(id)) || null;
  };

  // Checkout returns { orders, totalAmount }: one order per seller in the cart.
  const navigateToOrderSuccess = (checkoutResult) => {
    const orders = Array.isArray(checkoutResult?.orders) ? checkoutResult.orders : [];
    const single = orders.length === 1 ? orders[0] : null;
    const shippingAddress = findAddressById(selectedShippingAddressId);
    navigate(ROUTES.ORDER_SUCCESS, {
      state: {
        orders,
        order: single,
        orderId: single?.id ?? null,
        orderNumber: single?.orderNumber ?? null,
        totalAmount: checkoutResult?.totalAmount ?? calculateTotal(),
        createdAt: new Date().toISOString(),
        itemCount: cartCount,
        shippingAddress,
      },
    });
  };

  const {
    acceptedAgreements,
    onAgreementToggle,
    onRequiredAgreementsChange,
    areAllAgreementsAccepted,
    getAcceptedAgreementIds,
  } = useAgreementsState();

  useEffect(() => {
    if (selectedPaymentType !== CART_PAYMENT_TYPES.EWALLET) {
      setSelectedPaymentType(CART_PAYMENT_TYPES.EWALLET);
    }
  }, [selectedPaymentType]);

  const proceedDisabled = useMemo(() => {
    // If we have an offer, we don't strictly need cartCount > 0
    if (!offerId && cartCount === 0) return true;

    // Basic requirement: address
    if (!selectedShippingAddressId) return true;

    const total = calculateTotal();
    if (total == null) return true;
    if (!eWallet || eWallet.balance < total) return true;

    return false;
  }, [cartCount, offerId, selectedShippingAddressId, eWallet, calculateTotal]);

  const placeOrder = useMutation({
    mutationKey: ['placeOrder'],
    mutationFn: (payload) => orderService.checkout(payload),
    onSuccess: (checkoutResult) => {
      logger.info('Checkout successful', { orderCount: checkoutResult?.orders?.length ?? 0 });
      resetCartState?.();
      // The wallet balance, the order lists and, for an accepted offer, the offer have changed.
      refreshOrders();
      if (offerId) queryClient.invalidateQueries({ queryKey: QUERY_KEYS.offers.all });
      showSuccess(
        t('cart_msg_order_placed_title', 'Siparişin oluşturuldu'),
        t('cart_msg_order_placed_description', 'Siparişin alındı. Kısa süre içinde onay e-postası alacaksın.'),
      );
      navigateToOrderSuccess(checkoutResult);
    },
    onError: (e) => {
      logger.error('Checkout failed:', e);
      showError(
        t('cart_msg_checkout_failed_title', 'Ödeme başarısız'),
        getErrorMessage(e, t('cart_msg_checkout_failed', 'Ödeme işlemi tamamlanamadı')),
      );
    },
  });

  const sendCode = useMutation({
    mutationFn: async () => {
      const startTime = Date.now() - 3000; // 3 seconds buffer for clock skew
      const verification = await orderService.initiatePaymentVerification({
        transactionType: CART_CHECKOUT_DEFAULTS.VERIFICATION_TRANSACTION_TYPE,
        couponCode: couponCode?.trim() || null,
        offerId: offerId || null,
      });
      return { verification, startTime };
    },
    onSuccess: async ({ verification, startTime }) => {
      showSuccess(
        t('cart_msg_verification_sent_title', 'Doğrulama kodu gönderildi'),
        t('cart_msg_verification_sent_description', 'Doğrulama kodu için e-postanı kontrol et.'),
      );
      setPaymentVerificationExpiresAtMs(new Date(verification.expiresAt).getTime());
      try {
        await fetchEmails(startTime);
      } catch (err) {
        logger.warn('Failed to fetch emails:', err);
      }
    },
    onError: (e) =>
      showError(
        t('cart_msg_verification_send_failed_title', 'Doğrulama başarısız'),
        getErrorMessage(e, t('cart_msg_verification_send_failed', 'Doğrulama kodu gönderilemedi')),
      ),
  });

  const isCheckingOut = placeOrder.isPending || sendCode.isPending;

  const handleCheckout = () => {
    // The cache knows about a running order at once; `isCheckingOut` only after the next render.
    if (isCheckingOut || queryClient.isMutating({ mutationKey: ['placeOrder'] }) > 0) return;
    logger.info('Initiating checkout process...', { paymentType: selectedPaymentType, offerId });
    const payload = {
      shippingAddressId: selectedShippingAddressId,
      billingAddressId: selectedBillingAddressId || selectedShippingAddressId,
      notes: String(notes || '').trim() || null,
      name: String(orderName || '').trim() || null,
      paymentType: selectedPaymentType,
      providerName: selectedPaymentType || 'EWALLET',
      paymentVerificationCode: String(paymentVerificationCode || '').trim() || null,
      agreementsAccepted: true,
      acceptedAgreementIds: getAcceptedAgreementIds(),
      couponCode: String(couponCode || '').trim() || null,
      offerId: offerId || null,
      deliveryMethod: deliveryMethod,
      meetupLocation: deliveryMethod === 'SAFE_MEETUP' ? meetupLocation : null,
    };

    logger.debug('Checkout payload prepared:', payload);

    placeOrder.mutate(payload);
  };

  /** Resolves true when the code was sent, so the caller can open the code step. */
  const sendVerificationCode = () =>
    sendCode.mutateAsync().then(
      () => true,
      () => false,
    );

  return {
    isCheckingOut,

    addresses,
    selectedShippingAddressId,
    setSelectedShippingAddressId,
    selectedBillingAddressId,
    setSelectedBillingAddressId,

    selectedPaymentType,
    setSelectedPaymentType,
    eWallet,
    paymentVerificationCode,
    setPaymentVerificationCode,
    paymentVerificationExpiresAtMs,
    notes,
    setNotes,
    orderName,
    setOrderName,
    deliveryMethod,
    setDeliveryMethod,
    meetupLocation,
    setMeetupLocation,

    handleCheckout,
    proceedDisabled,
    shippingFee,
    calculateTotal,
    sendVerificationCode,
    emails,
    fetchEmails,

    // Agreement related
    acceptedAgreements,
    onRequiredAgreementsChange,
    onAgreementToggle,
    areAllAgreementsAccepted,
  };
};
