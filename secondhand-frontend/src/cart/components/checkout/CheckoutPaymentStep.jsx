import { useTranslation } from 'react-i18next';
import { useState, memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2 } from 'lucide-react';
import PaymentAgreementsSection from '../../../payments/components/PaymentAgreementsSection.jsx';
import { formatCurrency } from '../../../common/formatters.js';
import { ewalletService } from '../../../ewallet/services/ewalletService.js';
import { ROUTES } from '../../../common/constants/routes.js';
import Button from '../../../common/components/ui/Button.jsx';
import CheckoutSection from './CheckoutSection.jsx';
import CheckoutStepHeader from './CheckoutStepHeader.jsx';
import CheckoutStepFooter from './CheckoutStepFooter.jsx';
import logger from '../../../common/utils/logger.js';

const SECTION_LINK =
  'shrink-0 rounded text-sm font-semibold text-text-link transition-colors duration-150 hover:text-text-linkHover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus';

// Payment and review in one step: the wallet is the only method, so the buyer checks the delivery,
// sees the wallet balance, accepts the agreements and asks for the verification code here.
const CheckoutPaymentStep = ({
  eWallet,
  calculateTotal,
  currency,
  addresses,
  selectedShippingAddressId,
  deliveryMethod,
  meetupLocation,
  orderName,
  notes,
  onEditDelivery,
  onNext,
  onBack,
  sendVerificationCode,
  acceptedAgreements,
  onAgreementToggle,
  onRequiredAgreementsChange,
  areAllAgreementsAccepted,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const totalAmount = calculateTotal();
  const cur = currency || 'TRY';
  const [spendingWarning, setSpendingWarning] = useState(null);
  const [warningAcknowledged, setWarningAcknowledged] = useState(false);
  const [isWorking, setIsWorking] = useState(false);

  const walletBalance = Number(eWallet?.balance || 0);
  // totalAmount is null until the backend pricing preview loads; never pay or warn on a guessed amount.
  const isPriced = totalAmount != null;
  const hasEnoughBalance = isPriced && !!eWallet && totalAmount <= walletBalance;
  const agreementsAccepted = areAllAgreementsAccepted();
  const canProceed = hasEnoughBalance && agreementsAccepted;
  const isMeetup = deliveryMethod === 'SAFE_MEETUP';
  const shippingAddress = addresses?.find((a) => String(a.id) === String(selectedShippingAddressId));

  const requestCode = async () => {
    const sent = await sendVerificationCode();
    if (sent) onNext();
  };

  const handleConfirm = async () => {
    if (!canProceed || isWorking) return;
    setIsWorking(true);
    try {
      if (!warningAcknowledged) {
        try {
          const res = await ewalletService.checkSpendingWarning(totalAmount);
          if (res?.warningTriggered) {
            setSpendingWarning(res);
            return;
          }
        } catch (e) {
          logger.warn('Spending warning check failed', e);
        }
      }
      await requestCode();
    } finally {
      setIsWorking(false);
    }
  };

  const handleContinueAnyway = async () => {
    setWarningAcknowledged(true);
    setSpendingWarning(null);
    setIsWorking(true);
    try {
      await requestCode();
    } finally {
      setIsWorking(false);
    }
  };

  let hint = null;
  if (canProceed) hint = t('checkout_hint_code_next', 'Son adımda sana gönderdiğimiz kodu gireceksin.');
  else if (isPriced && !hasEnoughBalance)
    hint = t('checkout_hint_balance', 'Devam etmek için cüzdanına bakiye yüklemelisin.');
  else if (!agreementsAccepted) hint = t('checkout_hint_agreements', 'Devam etmek için sözleşmeleri onaylamalısın.');

  const editButton = (
    <button type="button" onClick={onEditDelivery} className={SECTION_LINK}>
      {t('change', 'Değiştir')}
    </button>
  );

  return (
    <div>
      <CheckoutStepHeader title={t('checkout_payment_title', 'Ödeme ve onay')} />

      <CheckoutSection
        title={isMeetup ? t('checkout_meetup', 'Elden güvenli buluşma') : t('shipping_address', 'Teslimat Adresi')}
        action={editButton}
      >
        <div className="space-y-0.5 text-base text-text-primary">
          {isMeetup ? (
            <p className="font-semibold">{meetupLocation}</p>
          ) : shippingAddress ? (
            <>
              <p className="font-semibold">{shippingAddress.title || t('address', 'Adres')}</p>
              <p className="break-words">{shippingAddress.addressLine}</p>
              <p>{[shippingAddress.city, shippingAddress.state].filter(Boolean).join(' / ')}</p>
            </>
          ) : (
            <p className="text-text-tertiary">{t('no_shipping_address_chosen', 'Teslimat adresi seçilmedi.')}</p>
          )}
          {(orderName || notes) && (
            <p className="pt-2 text-sm text-text-tertiary">{[orderName, notes].filter(Boolean).join(' · ')}</p>
          )}
        </div>
      </CheckoutSection>

      <CheckoutSection
        title={t('checkout_pay_with_wallet', 'Cüzdan ile ödeme')}
        action={
          <button type="button" onClick={() => navigate(ROUTES.EWALLET)} className={SECTION_LINK}>
            {t('top_up_balance', 'Bakiye yükle')}
          </button>
        }
      >
        <dl className="flex flex-wrap gap-x-14 gap-y-4">
          <div>
            <dt className="text-sm text-text-tertiary">{t('checkout_wallet_balance', 'Bakiye')}</dt>
            <dd className="text-2xl font-bold tabular-nums tracking-tight text-text-primary">
              {formatCurrency(walletBalance, cur)}
            </dd>
          </div>
          {isPriced && hasEnoughBalance && (
            <div>
              <dt className="text-sm text-text-tertiary">{t('checkout_balance_after', 'Ödeme sonrası')}</dt>
              <dd className="text-2xl font-bold tabular-nums tracking-tight text-text-tertiary">
                {formatCurrency(walletBalance - totalAmount, cur)}
              </dd>
            </div>
          )}
        </dl>
        {isPriced && !hasEnoughBalance && (
          <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-status-error-text" role="alert">
            <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
            <span>
              {t('checkout_insufficient_balance', {
                defaultValue: 'Bakiye yetersiz, {{amount}} eksik.',
                amount: formatCurrency(Math.max(totalAmount - walletBalance, 0), cur),
              })}
            </span>
          </p>
        )}
      </CheckoutSection>

      <CheckoutSection title={t('checkout_agreements', 'Sözleşmeler')}>
        <PaymentAgreementsSection
          acceptedAgreements={acceptedAgreements}
          onToggle={onAgreementToggle}
          onRequiredAgreementsChange={onRequiredAgreementsChange}
        />
      </CheckoutSection>

      {spendingWarning && (
        <div className="mb-7 flex items-start gap-3 rounded-lg bg-status-warning-bg p-5" role="alert">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-status-warning-text" strokeWidth={1.5} aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-base font-semibold text-text-primary">
              {t('spending_limit_warning', 'Harcama limiti uyarısı')}
            </p>
            <p className="mt-0.5 text-sm text-text-secondary">
              {t('checkout_spending_warning_body', {
                defaultValue: 'Bu siparişle bu ayki harcaman {{amount}} olacak.',
                amount: formatCurrency(spendingWarning.projectedSpending, cur),
              })}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={handleContinueAnyway} disabled={isWorking}>
                {t('continue_anyway', 'Yine de devam et')}
              </Button>
              <Button variant="ghost" onClick={() => setSpendingWarning(null)}>
                {t('cancel', 'İptal')}
              </Button>
            </div>
          </div>
        </div>
      )}

      <CheckoutStepFooter onBack={onBack} backDisabled={isWorking} hint={hint}>
        {!spendingWarning && (
          <Button size="xl" onClick={handleConfirm} disabled={!canProceed || isWorking}>
            {isWorking ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden strokeWidth={1.5} />
                <span>{t('sending_code', 'Kod Gönderiliyor…')}</span>
              </>
            ) : isPriced ? (
              t('checkout_confirm_send_code', {
                defaultValue: '{{amount}} öde, kodu gönder',
                amount: formatCurrency(totalAmount, cur),
              })
            ) : (
              t('checkout_price_loading', 'Fiyat hesaplanıyor')
            )}
          </Button>
        )}
      </CheckoutStepFooter>
    </div>
  );
};

export default memo(CheckoutPaymentStep);
