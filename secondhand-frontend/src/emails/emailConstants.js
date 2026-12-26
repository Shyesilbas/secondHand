import { MINUTE_MS } from '../common/constants/time.js';

export const EMAIL_FILTERS = Object.freeze({
  ALL: 'ALL',
  ORDERS: 'ORDERS',
  PAYMENTS: 'PAYMENTS',
  OFFERS: 'OFFERS',
  ACCOUNT_SECURITY: 'ACCOUNT_SECURITY',
  SYSTEM_NOTIFICATIONS: 'SYSTEM_NOTIFICATIONS',
  LEGAL: 'LEGAL',
  PROMOTIONS: 'PROMOTIONS',
});

export const EMAIL_FOLDER_ITEMS = Object.freeze([
  { id: EMAIL_FILTERS.ALL, label: 'Tümü' },
  { id: EMAIL_FILTERS.ORDERS, label: 'Siparişler' },
  { id: EMAIL_FILTERS.PAYMENTS, label: 'Ödemeler' },
  { id: EMAIL_FILTERS.OFFERS, label: 'Teklifler' },
  { id: EMAIL_FILTERS.ACCOUNT_SECURITY, label: 'Güvenlik' },
  { id: EMAIL_FILTERS.SYSTEM_NOTIFICATIONS, label: 'Bildirimler' },
  { id: EMAIL_FILTERS.LEGAL, label: 'Sözleşmeler' },
]);

export const EMAIL_DEFAULTS = Object.freeze({
  PAGE: 0,
  PAGE_SIZE: 20,
});

/** React Query: posta kutusu listesi için stale süre */
export const EMAIL_QUERY_STALE_MS = 2 * MINUTE_MS;

export const getEmailFolderLabel = (filterType) => {
  const match = EMAIL_FOLDER_ITEMS.find((item) => item.id === filterType);
  return match ? match.label : 'Gelen kutusu';
};
