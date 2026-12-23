import { ORDER_STATUSES } from '../constants/orderUiConstants.js';
import { PAYMENT_STATUSES } from '../../payments/paymentSchema.js';
import { resolveEnumLabel } from '../../common/formatters.js';

const statusUpper = (status) => String(status || '').toUpperCase();

const translateIfPresent = (t, key) => {
  if (!t || !key) return null;
  const translated = t(key);
  return translated && translated !== key ? translated : null;
};

export const getOrderStatusLabel = (t, enums, status) => {
  if (!status) return '';
  const key = `order_status_${String(status).toLowerCase()}`;
  return translateIfPresent(t, key) || resolveEnumLabel(enums, 'orderStatuses', status) || status;
};

export const getShippingStatusLabel = (t, enums, status) => {
  if (!status) return '';
  const key = `shipping_status_${String(status).toLowerCase()}`;
  return translateIfPresent(t, key) || resolveEnumLabel(enums, 'shippingStatuses', status) || status;
};

export const getPaymentStatusLabel = (t, enums, status) => {
  if (!status) return '';
  const normalized = statusUpper(status);
  const key = normalized === PAYMENT_STATUSES.PAID
    ? 'payment_status_completed'
    : `payment_status_${normalized.toLowerCase()}`;
  return translateIfPresent(t, key) || resolveEnumLabel(enums, 'paymentStatuses', status) || status;
};

export const getPaymentProviderLabel = (t, providerName) => {
  if (!providerName) return '';
  const normalized = String(providerName).trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
  return translateIfPresent(t, `payment_provider_${normalized}`) || providerName;
};

export const getOrderStatusBadgeVariant = (status) => {
  const value = statusUpper(status);
  if ([ORDER_STATUSES.COMPLETED, ORDER_STATUSES.DELIVERED].includes(value)) {
    return 'success';
  }
  if ([
    ORDER_STATUSES.CONFIRMED,
    ORDER_STATUSES.PROCESSING,
    ORDER_STATUSES.SHIPPED,
    ORDER_STATUSES.MEETUP_PENDING,
    ORDER_STATUSES.HANDOVER_CONFIRMED,
    ORDER_STATUSES.PENDING
  ].includes(value)) {
    return 'warning';
  }
  if ([
    ORDER_STATUSES.CANCELLED,
    ORDER_STATUSES.REFUNDED,
    ORDER_STATUSES.VERIFICATION_LOCKED,
    'FAILED'
  ].includes(value)) {
    return 'error';
  }
  return 'neutral';
};

export const getPaymentStatusIndicatorClass = (status) => {
  const s = statusUpper(status);
  if ([PAYMENT_STATUSES.COMPLETED, PAYMENT_STATUSES.PAID].includes(s)) {
    return 'bg-status-success';
  }
  if ([PAYMENT_STATUSES.ESCROW, PAYMENT_STATUSES.PARTIALLY_REFUNDED].includes(s)) {
    return 'bg-status-warning';
  }
  if ([PAYMENT_STATUSES.FAILED, PAYMENT_STATUSES.CANCELLED, PAYMENT_STATUSES.REFUNDED].includes(s)) {
    return 'bg-status-error';
  }
  if (s === PAYMENT_STATUSES.PENDING) {
    return 'bg-text-muted';
  }
  return 'bg-text-muted';
};

export const getPaymentStatusTextClass = (status) => {
  const s = statusUpper(status);
  if ([PAYMENT_STATUSES.COMPLETED, PAYMENT_STATUSES.PAID].includes(s)) {
    return 'text-status-success-text';
  }
  if ([PAYMENT_STATUSES.ESCROW, PAYMENT_STATUSES.PARTIALLY_REFUNDED].includes(s)) {
    return 'text-status-warning-text';
  }
  if ([PAYMENT_STATUSES.FAILED, PAYMENT_STATUSES.CANCELLED, PAYMENT_STATUSES.REFUNDED].includes(s)) {
    return 'text-status-error-text';
  }
  if (s === PAYMENT_STATUSES.PENDING) {
    return 'text-text-tertiary';
  }
  return 'text-text-secondary';
};
