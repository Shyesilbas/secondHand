import { useTranslation } from 'react-i18next';
import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { formatCurrency } from '../../common/formatters.js';
import WalletOperationModal from './modals/WalletOperationModal.jsx';
import { WALLET_OPERATION_MODES as MODES } from '../paymentSchema.js';
import { Button } from '../../common/components/ui/index.js';

/** One wallet limit: what it means on the left, its value and the edit action on the right. */
const SettingRow = ({ label, description, value, editLabel, onEdit }) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 py-5">
      <div className="min-w-0 flex-1 basis-52">
        <h3 className="text-base font-semibold text-text-primary">{label}</h3>
        <p className="mt-0.5 text-sm text-text-tertiary">{description}</p>
      </div>
      <p className="text-lg font-bold tabular-nums tracking-tight text-text-primary">{value}</p>
      <Button variant="soft" onClick={onEdit} aria-label={editLabel}>
        {t('edit', 'Düzenle')}
      </Button>
    </div>
  );
};

// Balance with the two money actions on the white panel; account limit and spending warning as rows
// next to it, each editable in place. One modal serves all four operations.
export const EWalletOverview = ({
  eWallet,
  loading,
  onDeposit,
  onWithdraw,
  onUpdateLimits,
  onUpdateSpendingWarningLimit,
}) => {
  const { t } = useTranslation();
  const [activeModal, setActiveModal] = useState(null);
  const modalSubmit = useMemo(
    () =>
      ({
        [MODES.DEPOSIT]: onDeposit,
        [MODES.WITHDRAW]: onWithdraw,
        [MODES.UPDATE_LIMIT]: onUpdateLimits,
        [MODES.UPDATE_WARNING]: onUpdateSpendingWarningLimit,
      })[activeModal] ?? null,
    [activeModal, onDeposit, onWithdraw, onUpdateLimits, onUpdateSpendingWarningLimit],
  );

  if (!eWallet) return null;

  return (
    <>
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2 lg:gap-12">
        <section className="rounded-lg border border-border-light bg-background-primary p-6 sm:p-8">
          <h2 className="text-base font-semibold text-text-secondary">{t('available_balance')}</h2>
          <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-text-primary">
            {formatCurrency(eWallet.balance || 0)}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" onClick={() => setActiveModal(MODES.DEPOSIT)} className="flex-1">
              <ArrowDownLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              {t('deposit')}
            </Button>
            <Button variant="secondary" size="lg" onClick={() => setActiveModal(MODES.WITHDRAW)} className="flex-1">
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              {t('withdraw')}
            </Button>
          </div>
        </section>

        <section>
          <h2 className="text-xl font-semibold tracking-tight text-text-primary">{t('wallet_limits', 'Limitler')}</h2>
          <div className="mt-1 divide-y divide-border-light">
            <SettingRow
              label={t('account_limit')}
              description={t('wallet_limit_hint', 'Cüzdanında tutabileceğin en yüksek bakiye.')}
              value={eWallet.limit ? formatCurrency(eWallet.limit) : t('unlimited', 'Limitsiz')}
              editLabel={t('update_account_limit')}
              onEdit={() => setActiveModal(MODES.UPDATE_LIMIT)}
            />
            <SettingRow
              label={t('warning_threshold')}
              description={t(
                'wallet_warning_hint',
                'Aylık cüzdan harcaman bu tutara yaklaşınca ödeme adımında uyarılırsın.',
              )}
              value={
                eWallet.spendingWarningLimit
                  ? formatCurrency(eWallet.spendingWarningLimit)
                  : t('not_configured', 'Tanımlanmamış')
              }
              editLabel={t('update_spending_warning_limit')}
              onEdit={() => setActiveModal(MODES.UPDATE_WARNING)}
            />
          </div>
        </section>
      </div>

      <WalletOperationModal
        isOpen={!!activeModal}
        onClose={() => setActiveModal(null)}
        mode={activeModal || MODES.DEPOSIT}
        onSubmit={modalSubmit || (() => {})}
        loading={loading}
        eWallet={eWallet}
      />
    </>
  );
};
