import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { buttonClasses } from '../../../common/components/ui/buttonStyles.js';
import Skeleton from '../../../common/components/ui/Skeleton.jsx';
import { ROUTES } from '../../../common/constants/routes.js';
import { formatCurrency } from '../../../common/formatters.js';
import { useEWallet } from '../../../ewallet/hooks/useEWallet.js';
import { usePendingEscrowAmount } from '../../../order/hooks/useOrderFlow.js';

/** Wallet balance and the sales income still held in escrow. A user without a wallet gets the way to open one. */
const AccountHubWallet = () => {
  const { t } = useTranslation();
  const { eWallet, loading, error, hasNoWallet } = useEWallet();
  const { pendingEscrowAmount } = usePendingEscrowAmount();
  const held = Number(pendingEscrowAmount) || 0;

  return (
    <section className="space-y-6 rounded-lg border border-border-light bg-background-primary p-6 sm:p-8">
      <div>
        <h2 className="text-base font-semibold text-text-secondary">{t('hub_wallet_title', 'Cüzdan')}</h2>
        {loading ? (
          <Skeleton className="mt-2 h-10 w-44" />
        ) : eWallet ? (
          <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-text-primary">
            {formatCurrency(eWallet.balance)}
          </p>
        ) : (
          <p className="mt-1 text-base text-text-primary">
            {error && !hasNoWallet ? error : t('hub_wallet_none', 'Henüz bir cüzdanın yok.')}
          </p>
        )}
        {held > 0 && (
          <p className="mt-1.5 text-sm tabular-nums text-text-secondary">
            {t('orders_sales_held', {
              defaultValue: '{{amount}} satış geliri güvencede bekliyor',
              amount: formatCurrency(held),
            })}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        <Link to={ROUTES.EWALLET} className={`flex-1 whitespace-nowrap ${buttonClasses('secondary', 'lg')}`}>
          {eWallet || loading ? t('load_balance', 'Bakiye Yükle') : t('hub_wallet_open', 'Cüzdana git')}
        </Link>
        <Link to={ROUTES.PAYMENTS} className={`flex-1 whitespace-nowrap ${buttonClasses('secondary', 'lg')}`}>
          {t('hub_wallet_history', 'Hareketler')}
        </Link>
      </div>
    </section>
  );
};

export default AccountHubWallet;
