export const CART_PAYMENT_TYPES = Object.freeze({
  EWALLET: 'EWALLET',
});

export const CART_CHECKOUT_DEFAULTS = Object.freeze({
  INITIAL_STEP: 1,
  INITIAL_CHECKOUT_STEP: 1,
  VERIFICATION_TRANSACTION_TYPE: 'ITEM_PURCHASE',
});

// Payment and review share one step: the wallet is the only payment method, so there is nothing to choose separately.
export const CART_CHECKOUT_STEPS = Object.freeze([
  { id: 1, labelKey: 'checkout_step_delivery', label: 'Teslimat' },
  { id: 2, labelKey: 'checkout_step_payment', label: 'Ödeme ve onay' },
  { id: 3, labelKey: 'checkout_step_verification', label: 'Doğrulama' },
]);
