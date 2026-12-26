import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, FileCheck2 } from 'lucide-react';
import { Button, Modal } from '../../common/components/ui/index.js';
import { formatCurrency } from '../../common/formatters.js';
import { useRequiredAgreements } from '../../agreements/hooks/useAgreements.js';
import { agreementLabel } from '../../agreements/agreements.js';
import AgreementModal from '../../agreements/components/AgreementModal.jsx';

const ShowcaseSuccessModal = ({
  isOpen,
  onClose,
  listingTitle,
  days,
  pricePaid,
  isExtension = false
}) => {
  const { t } = useTranslation();
  const [selectedAgreement, setSelectedAgreement] = useState(null);
  const { agreements: paymentAgreements = [] } = useRequiredAgreements('ONLINE_PAYMENT');

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={
          isExtension
            ? t('showcase_extended_title', 'Vitrin Süresi Uzatıldı')
            : t('showcase_success_title', 'İlanınız Vitrine Taşındı!')
        }
        size="sm"
        footer={
          <Button className="w-full sm:w-auto" onClick={onClose}>
            {t('close', 'Kapat')}
          </Button>
        }
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="mt-0.5 h-6 w-6 shrink-0 text-status-success"
              strokeWidth={1.5}
              aria-hidden
            />
            <p className="text-base text-text-secondary">
              {listingTitle ? (
                <>
                  <span className="font-semibold text-text-primary">{listingTitle}</span>{' '}
                </>
              ) : null}
              {isExtension
                ? t(
                  'showcase_extended_desc',
                  'ilanınızın vitrin süresi başarıyla uzatıldı.'
                )
                : t(
                  'showcase_success_desc',
                  'ilanınız öne çıkarıldı.'
                )}
            </p>
          </div>

          {(days || pricePaid) && (
            <dl className="divide-y divide-border-light text-sm">
              {days && (
                <div className="flex items-baseline justify-between py-3">
                  <dt className="text-text-secondary">
                    {isExtension ? t('added_duration', 'Eklenen Süre') : t('showcase_duration', 'Vitrin Süresi')}
                  </dt>
                  <dd className="font-semibold tabular-nums text-text-primary">{t('days_count', { count: days, defaultValue: '{{count}} Gün' })}</dd>
                </div>
              )}
              {pricePaid && (
                <div className="flex items-baseline justify-between py-3">
                  <dt className="text-text-secondary">{t('amount_paid', 'Ödenen Tutar')}</dt>
                  <dd className="text-xl font-bold tracking-tight tabular-nums text-text-primary">
                    {formatCurrency(Number(pricePaid), 'TRY')}
                  </dd>
                </div>
              )}
            </dl>
          )}

          {paymentAgreements.length > 0 && (
            <div className="space-y-1 border-t border-border-light pt-4">
              <span className="block text-sm text-text-tertiary">
                {t('approved_agreements', 'Onaylanan Sözleşmeler')}
              </span>
              <div>
                {paymentAgreements.map((agreement) => (
                  <div
                    key={agreement.agreementId}
                    className="flex items-center justify-between gap-2 py-1.5 text-sm"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <FileCheck2
                        className="h-3.5 w-3.5 shrink-0 text-status-success"
                        strokeWidth={1.5}
                        aria-hidden
                      />
                      <span className="truncate text-text-primary">
                        {agreementLabel(t, agreement.agreementType)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedAgreement(agreement)}
                      className="shrink-0 rounded-sm font-semibold text-text-link hover:text-text-linkHover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
                    >
                      {t('read', 'Oku')}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>

      <AgreementModal
        agreement={selectedAgreement}
        open={Boolean(selectedAgreement)}
        onClose={() => setSelectedAgreement(null)}
        isAccepted={true}
      />
    </>
  );
};

export default ShowcaseSuccessModal;
