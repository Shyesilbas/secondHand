/** [i18n key, Turkish default] per backend cancel/refund reason. */
export const CANCEL_REFUND_REASON_LABELS = Object.freeze({
  DEFECTIVE_PRODUCT: ['cancel_refund_reason_defective_product', 'Ürün kusurlu'],
  WRONG_ITEM: ['cancel_refund_reason_wrong_item', 'Yanlış ürün gönderildi'],
  NOT_AS_DESCRIBED: ['cancel_refund_reason_not_as_described', 'Ürün açıklamaya uymuyor'],
  CHANGED_MIND: ['cancel_refund_reason_changed_mind', 'Vazgeçtim'],
  DELAYED_DELIVERY: ['cancel_refund_reason_delayed_delivery', 'Teslimat gecikti'],
  OTHER: ['cancel_refund_reason_other', 'Diğer'],
});

export const getCancelRefundReasonLabel = (t, reason) => {
  const label = CANCEL_REFUND_REASON_LABELS[reason];
  return label ? t(...label) : reason;
};
