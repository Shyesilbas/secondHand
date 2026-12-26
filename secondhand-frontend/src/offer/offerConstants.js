export const OFFER_STATUSES = Object.freeze({
  PENDING: 'PENDING',
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED',
  EXPIRED: 'EXPIRED',
  COMPLETED: 'COMPLETED',
});

export const OFFER_TABS = Object.freeze({
  MADE: 'made',
  RECEIVED: 'received',
});

export const OFFER_DEFAULTS = Object.freeze({
  PAGE: 0,
  PAGE_SIZE: 5,
  MIN_QUANTITY: 1,
  MIN_TOTAL_PRICE_EXCLUSIVE: 0,
  FALLBACK_CURRENCY: 'TRY',
  FALLBACK_LISTING_TITLE: 'Listing',
});
