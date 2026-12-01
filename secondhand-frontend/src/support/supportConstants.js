export const SUPPORT_QUERY_KEYS = Object.freeze({
  all: ['support'],
  mine: (filters) => ['support', 'mine', filters],
});

export const SUPPORT_CATEGORIES = Object.freeze([
  ['PAYMENT_ISSUE', 'support_cat_payment', 'Ödeme sorunu'],
  ['DELIVERY_ISSUE', 'support_cat_delivery', 'Teslimat sorunu'],
  ['ITEM_PROBLEM', 'support_cat_item', 'Ürünle ilgili sorun'],
  ['REFUND_ISSUE', 'support_cat_refund', 'İade sorunu'],
  ['OTHER', 'support_cat_other', 'Diğer'],
]);

/** The only category of a SANCTION subject (an appeal against a team restriction). */
export const SUPPORT_SANCTION_CATEGORY = Object.freeze(['SANCTION_APPEAL', 'support_cat_sanction', 'Kısıtlama itirazı']);

export const SUPPORT_STATUS = Object.freeze({
  OPEN: ['support_status_open', 'Alındı', 'bg-status-warning'],
  IN_PROGRESS: ['support_status_in_progress', 'İnceleniyor', 'bg-accent-teal'],
  RESOLVED: ['support_status_resolved', 'Yanıtlandı', 'bg-status-success'],
});

export const SUPPORT_OPEN_STATUSES = Object.freeze(['OPEN', 'IN_PROGRESS']);

/** Backend limits from CreateSupportRequestRequest. */
export const SUPPORT_MESSAGE_MIN = 10;
export const SUPPORT_MESSAGE_MAX = 2000;
