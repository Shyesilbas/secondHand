import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { AGREEMENT_TYPE_LABELS } from '../../../../agreements/agreements.js';
import { formatCurrency } from '../../../formatters.js';

const getAgreementLabel = (agreement, t) => {
  const type = agreement?.agreementType;
  if (type === 'DISTANCE_SELLING') return t('agreement_distance_selling', 'Mesafeli Satış Sözleşmesi');
  if (type === 'PAYMENT_TERMS') return t('agreement_payment_terms', 'Ödeme ve Üyelik Koşulları');
  if (type === 'TERMS_OF_SERVICE') return t('agreement_terms_of_service', 'Kullanıcı Sözleşmesi');
  if (type === 'KVKK') return t('agreement_kvkk', 'KVKK Aydınlatma Metni');
  if (type === 'PRIVACY_POLICY') return t('agreement_privacy_policy', 'Gizlilik Politikası');
  return (
    (t ? t(`agreement_${String(type).toLowerCase()}`, AGREEMENT_TYPE_LABELS[type]) : null) ||
    AGREEMENT_TYPE_LABELS[type] ||
    agreement?.title ||
    (t ? t('agreement_membership', 'Üyelik Sözleşmesi') : 'Üyelik Sözleşmesi')
  );
};

const PremiumUpgradePlanStep = ({
  premiumPrice,
  features,
  agreements,
  acceptedAgreements,
  onAgreementToggle,
  fallbackAccepted,
  onFallbackToggle
}) => {
  const { t } = useTranslation();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-md bg-background-tertiary px-6 py-5">
        <div className="min-w-0">
          <span className="text-base font-bold tracking-tight text-text-primary">
            {t('premium_plan_title', 'PRO Üyelik Planı')}
          </span>
          <p className="mt-0.5 text-sm text-text-secondary">
            {t('auto_renews_monthly', 'Aylık yenilenir, dilediğiniz an tek tıkla iptal edilebilir.')}
          </p>
        </div>

        <div className="flex items-baseline gap-1">
          <span className="text-3xl font-bold tabular-nums tracking-tight text-text-price">
            {premiumPrice != null ? formatCurrency(premiumPrice, 'TRY') : '—'}
          </span>
          <span className="text-sm font-normal text-text-secondary">
            / {t('per_month', 'ay')}
          </span>
        </div>
      </div>

      <div>
        <div className="grid grid-cols-12 border-b border-border-light pb-3 text-sm font-semibold">
          <div className="col-span-5 text-text-secondary">{t('privileges', 'Ayrıcalık')}</div>
          <div className="col-span-3 text-text-tertiary">{t('standard', 'Standart')}</div>
          <div className="col-span-4 text-text-primary">{t('pro_membership', 'PRO Plan')}</div>
        </div>

        <div className="divide-y divide-border-light text-sm">
          {features.map((feature) => (
            <div
              key={feature.label}
              className="grid grid-cols-12 items-center py-3"
            >
              <div className="col-span-5 pr-2 font-medium text-text-primary">{feature.label}</div>
              <div className="col-span-3 tabular-nums text-text-tertiary">{feature.free}</div>
              <div className="col-span-4 flex items-center gap-1.5 font-bold tabular-nums text-text-primary">
                <Check className="h-3.5 w-3.5 shrink-0 text-status-success" strokeWidth={1.5} aria-hidden />
                <span>{feature.premium}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {agreements && agreements.length > 0 ? (
          agreements.map((agreement) => {
            const isChecked = acceptedAgreements.has(agreement.agreementId);
            return (
              <label
                key={agreement.agreementId}
                className="flex cursor-pointer select-none items-start gap-3 text-sm text-text-secondary"
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onAgreementToggle(agreement.agreementId)}
                  className="h-5 w-5 shrink-0 cursor-pointer accent-accent-teal"
                />
                <span>
                  <span className="font-medium text-text-primary">{getAgreementLabel(agreement, t)}</span>{' '}
                  {t('kosullarini_kabul_ediyorum', 'metnini okudum, onaylıyorum.')}
                </span>
              </label>
            );
          })
        ) : (
          <label className="flex cursor-pointer select-none items-start gap-3 text-sm text-text-secondary">
            <input
              type="checkbox"
              checked={fallbackAccepted}
              onChange={(e) => onFallbackToggle(e.target.checked)}
              className="h-5 w-5 shrink-0 cursor-pointer accent-accent-teal"
            />
            <span>
              <span className="font-medium text-text-primary">
                {t('distance_sales_pro_terms', 'Mesafeli Satış ve PRO Üyelik Koşulları')}
              </span>{' '}
              {t('kosullarini_kabul_ediyorum', 'metnini okudum, onaylıyorum.')}
            </span>
          </label>
        )}
      </div>

    </div>
  );
};

export default PremiumUpgradePlanStep;
