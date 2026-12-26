import { useTranslation } from 'react-i18next';
import { Copy } from 'lucide-react';
import { formatCurrency, formatDateTime } from '../../formatters.js';
import { PAYMENT_DIRECTIONS, PAYMENT_STATUSES, transactionTypeLabel } from '../../../payments/paymentSchema.js';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import Modal from '../ui/Modal.jsx';
import SupportRequestButton from '../../../support/components/SupportRequestButton.jsx';

const StatusText = ({ status, isSuccess }) => {
  const { t } = useTranslation();
  const [variant, label] =
    status === PAYMENT_STATUSES.ESCROW
      ? ['warning', t('in_escrow', 'Havuzda')]
      : isSuccess
        ? ['success', t('confirmed', 'Onaylandı')]
        : ['error', t('failed', 'Başarısız')];

  return (
    <Badge variant={variant} dot>
      {label}
    </Badge>
  );
};

const InfoRow = ({ label, value, isCopyable, copyLabel }) => (
  <div className="flex items-start justify-between gap-4 py-3 text-sm">
    <dt className="shrink-0 text-text-secondary">{label}</dt>
    <dd className="flex min-w-0 items-center gap-2 text-right font-semibold text-text-primary">
      <span className="break-all tabular-nums">{value || '-'}</span>
      {isCopyable && value && (
        <button
          type="button"
          onClick={() => navigator.clipboard.writeText(value)}
          aria-label={copyLabel}
          className="rounded-full p-1.5 text-text-tertiary transition-colors hover:text-text-primary print:hidden"
        >
          <Copy className="h-4 w-4" strokeWidth={1.5} />
        </button>
      )}
    </dd>
  </div>
);

const PaymentReceiptModal = ({ isOpen, onClose, payment }) => {
  const { t } = useTranslation();
  if (!payment) return null;
  const isIncoming = payment.paymentDirection === PAYMENT_DIRECTIONS.INCOMING;
  const breakdown = payment.sellerBreakdown || null;
  // Full reference: what the user copies or reads out to support must match the record exactly.
  const transactionId = payment.paymentId || payment.id ? String(payment.paymentId || payment.id) : null;

  const supportSubject = payment.paymentId
    ? {
        type: 'PAYMENT',
        paymentId: payment.paymentId,
        label: payment.listingTitle || payment.description || transactionTypeLabel(t, payment.transactionType),
        currency: payment.currency,
        items: [],
        defaultCategory: 'PAYMENT_ISSUE',
      }
    : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('digital_invoice')}
      size="sm"
      footer={
        <>
          {supportSubject && (
            <span className="mr-auto print:hidden">
              <SupportRequestButton subject={supportSubject} />
            </span>
          )}
          <Button variant="soft" onClick={onClose}>
            {t('back', 'Geri')}
          </Button>
          <Button onClick={() => window.print()}>{t('download_pdf', 'PDF İndir')}</Button>
        </>
      }
    >
      <div className="mb-3 rounded-lg bg-background-tertiary px-5 py-6 text-center">
        <p className="text-sm text-text-secondary">{t('total_amount')}</p>
        <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums text-text-price">
          {isIncoming ? '+' : '-'}
          {formatCurrency(payment.amount)}
        </p>
        <p className="mt-2 flex items-center justify-center gap-3 text-sm text-text-secondary">
          <StatusText status={payment.status} isSuccess={payment.isSuccess} />
          <span aria-hidden>·</span>
          <span>{isIncoming ? t('incoming', 'Gelen') : t('outgoing', 'Giden')}</span>
        </p>
      </div>
      <dl className="divide-y divide-border-light">
        <InfoRow label={t('transaction_category')} value={transactionTypeLabel(t, payment.transactionType)} />
        <InfoRow label={t('date')} value={formatDateTime(payment.processedAt || payment.createdAt)} />
        <InfoRow label={t('payment_method')} value={payment.providerName} />
        <InfoRow
          label={t('reference_id')}
          value={transactionId}
          isCopyable
          copyLabel={t('copy_reference', 'Referans numarasını kopyala')}
        />
        {payment.listingTitle && <InfoRow label={t('product_item')} value={payment.listingTitle} />}
        {breakdown && (
          <>
            <InfoRow label={t('receipt_sale_amount', 'Satış tutarı')} value={formatCurrency(breakdown.saleAmount)} />
            {Number(breakdown.commission) > 0 && (
              <InfoRow
                label={
                  breakdown.commissionRate != null
                    ? t('receipt_commission_rate', 'Komisyon (%{{rate}})', { rate: Number(breakdown.commissionRate) })
                    : t('receipt_commission', 'Komisyon')
                }
                value={`-${formatCurrency(breakdown.commission)}`}
              />
            )}
            {Number(breakdown.shippingDeduction) > 0 && (
              <InfoRow
                label={t('receipt_shipping_deduction', 'Kargo kesintisi')}
                value={`-${formatCurrency(breakdown.shippingDeduction)}`}
              />
            )}
            <InfoRow label={t('receipt_net_payout', 'Size aktarılan')} value={formatCurrency(breakdown.netAmount)} />
          </>
        )}
        <InfoRow label={t('sender')} value={payment.senderDisplayName || t('anonymous', 'Anonim')} />
        <InfoRow label={t('recipient')} value={payment.receiverDisplayName || t('anonymous', 'Anonim')} />
      </dl>
      <p className="mt-4 text-xs leading-relaxed text-text-tertiary">
        {t('verified_by_secondhand_pay')}. {t('this_digital_invoice_is_a_confirmation_o')}
      </p>
    </Modal>
  );
};
export default PaymentReceiptModal;
