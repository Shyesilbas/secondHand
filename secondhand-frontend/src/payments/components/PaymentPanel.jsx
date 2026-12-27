import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import Button from '../../common/components/ui/Button.jsx';
import { ROUTES } from '../../common/constants/routes.js';
import { formatPaymentAmount } from '../utils/formatPaymentAmount.js';
import PaymentAgreementsSection from './PaymentAgreementsSection.jsx';

/** Total, wallet and agreements of the chosen draft. The backend quote decides whether the wallet covers the fee. */
const PaymentPanel = ({
  selectedListing,
  feeConfig,
  feeQuote,
  isProcessingPayment,
  onPayment,
  eWallet,
  agreementsAccepted,
  acceptedAgreementIds,
  onAgreementToggle,
  onRequiredAgreementsChange,
}) => {
  const { t } = useTranslation();
  const isShort = feeQuote?.sufficientBalance === false;
  const total = feeConfig ? formatPaymentAmount(feeConfig.totalCreationFee) : null;

  let blockedReason = null;
  if (isShort) blockedReason = t('listing_fee_short', 'Cüzdan bakiyen bu ücret için yetersiz.');
  else if (!agreementsAccepted) blockedReason = t('payment_accept_agreements', 'Ödeme sözleşmelerini onaylamalısın');

  return (
    <aside className="rounded-lg border border-border-light bg-background-primary p-6 sm:p-8 lg:sticky lg:top-24 lg:col-span-5">
      {selectedListing ? (
        <>
          <p className="text-base font-semibold text-text-secondary">{t('total_due', 'Ödenecek Tutar')}</p>
          <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-text-price">{total}</p>
          <p className="mt-2 truncate text-sm text-text-secondary">{selectedListing.title}</p>

          <div className="mt-6 border-t border-border-light pt-5">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-text-secondary">{t('ewallet', 'Cüzdanım')}</span>
              {eWallet && (
                <span className="font-semibold tabular-nums text-text-primary">
                  {formatPaymentAmount(eWallet.balance)}
                </span>
              )}
            </div>
            {isShort && (
              <Link
                to={`${ROUTES.PAYMENT_METHODS}?tab=ewallet`}
                className="mt-2 inline-block rounded-sm text-sm font-semibold text-text-link hover:text-text-linkHover focus-ring"
              >
                {t('top_up_balance', 'Bakiye yükle')}
              </Link>
            )}
          </div>

          <div className="mt-3">
            <PaymentAgreementsSection
              acceptedAgreements={acceptedAgreementIds}
              onToggle={onAgreementToggle}
              onRequiredAgreementsChange={onRequiredAgreementsChange}
            />
          </div>

          <Button
            size="lg"
            onClick={onPayment}
            disabled={isProcessingPayment || Boolean(blockedReason) || !total}
            className="mt-4 w-full"
          >
            {isProcessingPayment && (
              <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" strokeWidth={1.5} aria-hidden />
            )}
            {isProcessingPayment
              ? t('processing', 'İşleniyor…')
              : t('pay_and_publish', { defaultValue: '{{amount}} öde ve yayınla', amount: total })}
          </Button>
          {blockedReason && <p className="mt-2 text-center text-sm text-text-tertiary">{blockedReason}</p>}
        </>
      ) : (
        <div className="py-6 text-center">
          <p className="text-base font-semibold text-text-primary">{t('no_listing_selected')}</p>
          <p className="mt-1 text-sm text-text-secondary">{t('choose_a_listing_to_pay_the_listing_fee')}</p>
        </div>
      )}
    </aside>
  );
};

export default PaymentPanel;
