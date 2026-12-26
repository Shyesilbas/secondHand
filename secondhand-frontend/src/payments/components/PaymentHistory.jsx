import { useTranslation } from 'react-i18next';
import { useMemo } from 'react';
import { ArrowDownLeft, ArrowUpRight, Receipt, RotateCcw } from 'lucide-react';
import { formatCurrency, formatLongDate } from '../../common/formatters.js';
import {
  PAYMENT_DIRECTIONS,
  PAYMENT_STATUSES,
  PAYMENT_TRANSACTION_TYPES,
  transactionTypeLabel,
} from '../paymentSchema.js';
import { EmptyState, Skeleton } from '../../common/components/ui/index.js';
import ErrorState from '../../common/components/ui/ErrorState.jsx';
import { DAY_MS } from '../../common/constants/time.js';
import { activeLocale } from '../../common/utils/locale.js';

const TIME_ZONE = 'Europe/Istanbul';
const TRADE_TYPES = [
  PAYMENT_TRANSACTION_TYPES.ITEM_PURCHASE,
  PAYMENT_TRANSACTION_TYPES.ITEM_SALE,
  PAYMENT_TRANSACTION_TYPES.REFUND,
];

// Calendar day in the marketplace time zone (YYYY-MM-DD), so grouping does not drift with the browser zone.
const dayKey = (value) => (value ? new Date(value).toLocaleDateString('en-CA', { timeZone: TIME_ZONE }) : '');
const timeOf = (value) =>
  value
    ? new Date(value).toLocaleTimeString(activeLocale(), {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: TIME_ZONE,
      })
    : '';

// Only a status that needs attention is written on the row; a settled payment has none.
const STATUS_NOTES = {
  [PAYMENT_STATUSES.ESCROW]: ['text-status-warning-text', 'payment_status_escrow'],
  [PAYMENT_STATUSES.PENDING]: ['text-status-warning-text', 'payment_status_pending'],
  [PAYMENT_STATUSES.DISPUTED]: ['text-status-warning-text', 'payment_status_disputed'],
  [PAYMENT_STATUSES.REFUNDED]: ['text-text-tertiary', 'payment_status_refunded'],
  [PAYMENT_STATUSES.PARTIALLY_REFUNDED]: ['text-text-tertiary', 'payment_status_partially_refunded'],
  [PAYMENT_STATUSES.FAILED]: ['text-status-error-text', 'payment_status_failed'],
  [PAYMENT_STATUSES.CANCELLED]: ['text-status-error-text', 'payment_status_cancelled'],
};
const SETTLED_STATUSES = [PAYMENT_STATUSES.PAID, PAYMENT_STATUSES.COMPLETED];

const statusNote = (payment) => {
  if (SETTLED_STATUSES.includes(payment.status)) return null;
  return STATUS_NOTES[payment.status] ?? (payment.isSuccess ? null : STATUS_NOTES[PAYMENT_STATUSES.FAILED]);
};

const PaymentRow = ({ payment, onShowReceipt }) => {
  const { t } = useTranslation();
  const isIncoming = payment.paymentDirection === PAYMENT_DIRECTIONS.INCOMING;
  const isRefund = payment.transactionType === PAYMENT_TRANSACTION_TYPES.REFUND;
  const Icon = isRefund ? RotateCcw : isIncoming ? ArrowDownLeft : ArrowUpRight;
  const type = transactionTypeLabel(t, payment.transactionType);
  // Fees and wallet movements have no other person worth naming, only trades do.
  const counterpart =
    payment.listingTitle && TRADE_TYPES.includes(payment.transactionType)
      ? isIncoming
        ? payment.senderDisplayName
        : payment.receiverDisplayName
      : null;
  const meta = [payment.listingTitle ? type : null, counterpart, timeOf(payment.processedAt || payment.createdAt)]
    .filter(Boolean)
    .join(' · ');
  const note = statusNote(payment);

  return (
    <li>
      <button
        type="button"
        onClick={() => onShowReceipt(payment)}
        className="group flex w-full items-center gap-4 rounded-md py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
      >
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${isIncoming ? 'bg-status-success-bg text-status-success-text' : 'bg-background-tertiary text-text-secondary'}`}
        >
          <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-base font-semibold text-text-primary group-hover:underline">
            {payment.listingTitle || type}
          </span>
          <span className="block text-sm tabular-nums text-text-tertiary">{meta}</span>
        </span>
        <span className="shrink-0 text-right">
          <span
            className={`block text-base font-bold tabular-nums tracking-tight sm:text-lg ${isIncoming ? 'text-status-success-text' : 'text-text-primary'}`}
          >
            {isIncoming ? '+' : '−'}
            {formatCurrency(payment.amount, payment.currency)}
          </span>
          {note && <span className={`block text-sm font-semibold ${note[0]}`}>{t(note[1])}</span>}
        </span>
      </button>
    </li>
  );
};

const HistorySkeleton = () => (
  <div className="divide-y divide-border-light" aria-hidden>
    {Array.from({ length: 6 }).map((_, i) => (
      <div key={i} className="flex items-center gap-4 py-4">
        <Skeleton className="h-11 w-11 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3.5 w-56" />
        </div>
        <Skeleton className="h-4 w-20" />
      </div>
    ))}
  </div>
);

/** Transactions grouped by day (newest first, as the backend sends them); a row opens the receipt. */
const PaymentHistory = ({ payments, onShowReceipt, hasActiveFilters, onClearFilters, isLoading, error, onRetry }) => {
  const { t } = useTranslation();

  const groups = useMemo(() => {
    const today = dayKey(new Date());
    const yesterday = dayKey(Date.now() - DAY_MS);
    const out = [];
    for (const payment of payments ?? []) {
      const at = payment.processedAt || payment.createdAt;
      const key = dayKey(at);
      let group = out[out.length - 1];
      if (!group || group.key !== key) {
        const label = key === today ? t('today') : key === yesterday ? t('yesterday') : formatLongDate(at);
        group = { key, label, items: [] };
        out.push(group);
      }
      group.items.push(payment);
    }
    return out;
  }, [payments, t]);

  if (isLoading) return <HistorySkeleton />;
  if (error) {
    return <ErrorState title={t('payments_load_failed')} description={error} onRetry={onRetry} />;
  }
  if (!payments?.length) {
    return (
      <EmptyState
        icon={Receipt}
        title={t('no_activity_found')}
        description={hasActiveFilters ? t('no_transactions_match_filters') : t('transaction_history_empty')}
        primaryAction={hasActiveFilters ? { label: t('reset_filters'), onClick: onClearFilters } : undefined}
      />
    );
  }

  return (
    <div className="space-y-9">
      {groups.map((group) => (
        <section key={group.key || 'unknown'} aria-label={group.label}>
          <h2 className="text-lg font-semibold tracking-tight text-text-primary">{group.label}</h2>
          <ul className="mt-1 divide-y divide-border-light">
            {group.items.map((payment, idx) => (
              <PaymentRow
                key={payment.paymentId || payment.id || idx}
                payment={payment}
                onShowReceipt={onShowReceipt}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};

export default PaymentHistory;
