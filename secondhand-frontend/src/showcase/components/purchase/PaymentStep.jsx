import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Alert, Button, buttonClasses } from '../../../common/components/ui/index.js';
import { ROUTES } from '../../../common/constants/routes.js';
import { formatCurrency } from '../../../common/formatters.js';
import PaymentAgreementsSection from '../../../payments/components/PaymentAgreementsSection.jsx';
import PurchaseListingStrip from './PurchaseListingStrip.jsx';

/** Step 2: price breakdown, wallet balance and agreements. */
export const PaymentStep = ({ purchase, title, isExtension, onClose }) => {
  const { t } = useTranslation();
  const {
    days,
    selectedQuote,
    totalCost,
    eWallet,
    hasEnoughBalance,
    acceptedAgreements,
    onAgreementToggle,
    onRequiredAgreementsChange,
    error,
  } = purchase;
  return (
    <div className="space-y-6">
      <PurchaseListingStrip listing={purchase.listing} title={title} isExtension={isExtension} />

      {/* Price Breakdown */}
      <div>
        <h3 className="mb-2 text-base font-bold tracking-tight text-text-primary">
          {t('fee_breakdown', 'Ücret Dökümü')}
        </h3>
        <dl className="text-sm">
          <div className="flex justify-between gap-4 py-1.5">
            <dt className="text-text-secondary">{t('selected_showcase_duration', 'Seçilen Vitrin Süresi')}</dt>
            <dd className="font-medium tabular-nums text-text-primary">
              {days} {t('days_short', 'gün')}
            </dd>
          </div>
          {selectedQuote && (
            <>
              <div className="flex justify-between gap-4 py-1.5">
                <dt className="text-text-secondary">
                  {t('daily_unit_fee_excl_vat', 'Günlük Birim Ücret (KDV Hariç)')}
                </dt>
                <dd className="tabular-nums text-text-primary">{formatCurrency(selectedQuote.dailyCost, 'TRY')}</dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5">
                <dt className="text-text-secondary">{t('subtotal', 'Ara toplam')}</dt>
                <dd className="tabular-nums text-text-primary">{formatCurrency(selectedQuote.subtotal, 'TRY')}</dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5">
                <dt className="text-text-secondary">KDV (%{selectedQuote.taxPercentage})</dt>
                <dd className="tabular-nums text-text-primary">{formatCurrency(selectedQuote.taxAmount, 'TRY')}</dd>
              </div>
            </>
          )}
          <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-border-light pt-3">
            <dt className="text-base font-bold text-text-primary">{t('grand_total', 'Genel Toplam')}</dt>
            <dd className="text-xl font-bold tracking-tight tabular-nums text-text-primary">
              {totalCost != null ? formatCurrency(totalCost, 'TRY') : '—'}
            </dd>
          </div>
        </dl>
      </div>

      {/* E-Wallet Balance Card */}
      <div>
        <h3 className="mb-2 text-base font-bold tracking-tight text-text-primary">
          {t('payment_method', 'Ödeme Yöntemi')}
        </h3>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <div>
            <p className="text-base font-semibold text-text-primary">{t('ewallet_balance', 'E-Cüzdan Bakiyesi')}</p>
            <p className="mt-0.5 tabular-nums text-text-secondary">
              {t('current_label', 'Mevcut')}: {formatCurrency(Number(eWallet?.balance ?? 0), 'TRY')}
              {hasEnoughBalance &&
                ` · ${t('after_transaction_remaining', 'İşlem sonrası kalan')}: ${formatCurrency(selectedQuote.balanceAfterPayment, 'TRY')}`}
            </p>
            {selectedQuote && !hasEnoughBalance && (
              <p className="mt-1 text-status-error-text">
                {t('insufficient_balance_needed', {
                  defaultValue: 'Bu işlem için {{amount}} ek bakiyeye ihtiyacın var.',
                  amount: formatCurrency(selectedQuote.shortfall, 'TRY'),
                })}
              </p>
            )}
          </div>
          {!hasEnoughBalance && (
            <Link to={ROUTES.EWALLET} onClick={onClose} className={buttonClasses('soft')}>
              {t('load_balance', 'Bakiye Yükle')}
            </Link>
          )}
        </div>
      </div>

      {/* Agreements */}
      <div>
        <PaymentAgreementsSection
          acceptedAgreements={acceptedAgreements}
          onToggle={onAgreementToggle}
          onRequiredAgreementsChange={onRequiredAgreementsChange}
        />
      </div>

      {error && <Alert message={error} />}
    </div>
  );
};

/** Back, or ask for the code. */
export const PaymentStepFooter = ({ purchase }) => {
  const { t } = useTranslation();
  const { backTo, loading, handleRequestVerificationCode, hasEnoughBalance, areAllAgreementsAccepted } = purchase;
  return (
    <>
      <Button variant="soft" className="sm:mr-auto" onClick={() => backTo(1)} disabled={loading}>
        <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden />
        <span>{t('change_duration', 'Süreyi Değiştir')}</span>
      </Button>
      <Button
        onClick={handleRequestVerificationCode}
        disabled={loading || !hasEnoughBalance || !areAllAgreementsAccepted()}
      >
        <span>
          {loading ? t('sending_code', 'Kod Gönderiliyor…') : t('send_verification_code', 'Doğrulama Kodu Gönder')}
        </span>
        <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden />
      </Button>
    </>
  );
};
