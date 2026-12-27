import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import EmptyState from '../../../common/components/ui/EmptyState.jsx';
import ErrorState from '../../../common/components/ui/ErrorState.jsx';
import PageHeader from '../../../common/components/ui/PageHeader.jsx';
import Skeleton from '../../../common/components/ui/Skeleton.jsx';
import { buttonClasses } from '../../../common/components/ui/buttonStyles.js';
import { ROUTES } from '../../../common/constants/routes.js';
import { useEWallet } from '../../../ewallet/hooks/useEWallet.js';
import { EWalletOverview } from '../WalletOverview.jsx';

const WalletSkeleton = () => (
  <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2 lg:gap-12" aria-busy="true">
    <Skeleton className="h-56 w-full rounded-xl" />
    <div className="space-y-6 py-2">
      <Skeleton className="h-7 w-32" />
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-full" />
    </div>
  </div>
);

// Owns the page header so its action (transaction history) sits on the same row as the title.
const EWalletSection = () => {
  const { t } = useTranslation();
  const {
    eWallet,
    loading,
    isLoading,
    error,
    hasNoWallet,
    refreshWallet,
    createEWallet,
    updateLimits,
    updateSpendingWarningLimit,
    deposit,
    withdraw,
  } = useEWallet({ enabled: true });

  let body;
  if (eWallet) {
    body = (
      <EWalletOverview
        eWallet={eWallet}
        loading={loading}
        onDeposit={deposit}
        onWithdraw={withdraw}
        onUpdateLimits={updateLimits}
        onUpdateSpendingWarningLimit={updateSpendingWarningLimit}
      />
    );
  } else if (isLoading) {
    body = <WalletSkeleton />;
  } else if (error && !hasNoWallet) {
    body = <ErrorState title={t('ewallet_load_failed', 'Cüzdan bilgisi yüklenemedi.')} onRetry={refreshWallet} />;
  } else {
    body = (
      <EmptyState
        title={t('no_ewallet_found')}
        description={t('ewallet_empty_desc')}
        primaryAction={{
          label: loading ? t('ewallet_creating') : t('ewallet_create'),
          onClick: () => createEWallet(),
          disabled: loading,
        }}
      />
    );
  }

  return (
    <>
      <PageHeader
        title={t('wallet')}
        subtitle={t('manage_your_wallet_balance_and_limits')}
        actions={
          eWallet ? (
            <Link to={ROUTES.PAYMENTS} className={buttonClasses('soft')}>
              {t('payment_history')}
            </Link>
          ) : null
        }
        className="mb-8"
      />
      {body}
    </>
  );
};

export default EWalletSection;
