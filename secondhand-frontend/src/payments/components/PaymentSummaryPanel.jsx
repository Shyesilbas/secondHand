import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Wallet } from 'lucide-react';
import ErrorState from '../../common/components/ui/ErrorState.jsx';
import Skeleton from '../../common/components/ui/Skeleton.jsx';
import { buttonClasses } from '../../common/components/ui/buttonStyles.js';
import { formatCurrency } from '../../common/formatters.js';
import { ROUTES } from '../../common/constants/routes.js';
import { usePaymentStatisticsQuery } from '../hooks/queries.js';

/** Sales income still held in escrow, then the all-time totals in each direction (`PaymentStatisticsDto`). */
const PaymentSummaryPanel = () => {
  const { t } = useTranslation();
  const { data: stats, isError, refetch } = usePaymentStatisticsQuery();

  return (
    <aside
      aria-label={t('payments_summary', 'Ödeme özeti')}
      className="rounded-lg border border-border-light bg-background-primary p-6 sm:p-8"
    >
      {isError && !stats ? (
        <ErrorState size="compact" title={t('payments_summary_failed', 'Özet yüklenemedi')} onRetry={refetch} />
      ) : (
        <>
          <p className="text-base font-semibold text-text-secondary">
            {t('payments_escrow_income', 'Güvencedeki satış gelirin')}
          </p>
          <div className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-text-primary">
            {stats ? formatCurrency(stats.escrowAmount) : <Skeleton className="h-11 w-48" />}
          </div>
          <p className="mt-2 text-sm text-text-secondary">
            {t('payments_escrow_note', 'Alıcı ürünü teslim aldığını onaylayınca cüzdanına geçer.')}
          </p>
          <dl className="mt-6 space-y-2.5 border-t border-border pt-5">
            {[
              {
                key: 'in',
                label: t('payments_total_incoming', 'Toplam gelen'),
                value: stats?.incomingAmount,
                tone: 'text-status-success-text',
              },
              {
                key: 'out',
                label: t('payments_total_outgoing', 'Toplam giden'),
                value: stats?.outgoingAmount,
                tone: 'text-text-primary',
              },
            ].map((item) => (
              <div key={item.key} className="flex items-baseline justify-between gap-4">
                <dt className="text-sm text-text-secondary">{item.label}</dt>
                <dd className={`text-lg font-bold tabular-nums tracking-tight ${item.tone}`}>
                  {stats ? formatCurrency(item.value) : <Skeleton className="h-6 w-24" />}
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}
      <Link to={`${ROUTES.PAYMENT_METHODS}?tab=ewallet`} className={`${buttonClasses('primary', 'lg')} mt-6 w-full`}>
        <Wallet className="h-4 w-4" strokeWidth={1.5} aria-hidden />
        {t('my_wallet')}
      </Link>
    </aside>
  );
};

export default PaymentSummaryPanel;
