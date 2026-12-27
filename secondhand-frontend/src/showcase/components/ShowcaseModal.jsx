import { useTranslation } from 'react-i18next';
import { Button, Modal, Skeleton } from '../../common/components/ui/index.js';
import PremiumUpgradeModal from '../../common/components/ui/PremiumUpgradeModal.jsx';
import { useShowcasePurchase } from '../hooks/useShowcasePurchase.js';
import { CodeStep, CodeStepFooter } from './purchase/CodeStep.jsx';
import { DurationStep, DurationStepFooter } from './purchase/DurationStep.jsx';
import { PaymentStep, PaymentStepFooter } from './purchase/PaymentStep.jsx';
import PurchaseProgress from './purchase/PurchaseProgress.jsx';
import { PURCHASE_STEPS } from './purchase/purchaseSteps.js';
import ShowcaseSuccessModal from './ShowcaseSuccessModal.jsx';

const STEP_PARTS = [
  [DurationStep, DurationStepFooter],
  [PaymentStep, PaymentStepFooter],
  [CodeStep, CodeStepFooter],
];

const ShowcaseModal = ({
  isOpen,
  onClose,
  listingId,
  listingTitle = '',
  onSuccess,
  isExtension = false,
  showcaseId = null,
  initialDays = 7,
}) => {
  const { t } = useTranslation();
  const purchase = useShowcasePurchase({ isOpen, listingId, listingTitle, isExtension, showcaseId, initialDays });
  const { currentStep, listing, listingError, successSummary } = purchase;

  if (!isOpen && !purchase.showSuccessNotification) return null;

  const resolvedTitle = listing?.title || listingTitle || t('promoted_listing', 'İlan');
  const step = PURCHASE_STEPS[currentStep - 1];
  const [StepBody, StepFooter] = STEP_PARTS[currentStep - 1];

  const title = isExtension
    ? t('extend_showcase_title', 'Vitrin Süresini Uzat')
    : t('promote_to_showcase_title', 'İlanı Vitrine Çıkar');

  const renderModalContent = () => {
    if (purchase.showSuccessNotification) return null;

    if (purchase.isLoading) {
      return (
        <Modal isOpen onClose={onClose} title={title} size="md">
          <div className="space-y-4 py-2" aria-busy="true">
            <Skeleton className="h-14 w-full" />
            <div className="grid grid-cols-4 gap-2.5">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
            <Skeleton className="h-12 w-full" />
          </div>
        </Modal>
      );
    }

    if (purchase.limitExceeded) {
      return (
        <Modal
          isOpen
          onClose={onClose}
          title={t('showcase_limit_reached', 'Vitrin Limitine Ulaştın')}
          size="sm"
          footer={
            <>
              <Button variant="soft" onClick={onClose}>
                {t('cancel', 'İptal')}
              </Button>
              <Button
                onClick={() =>
                  purchase.askForUpgrade(
                    t('plan_reached_showcase_limit', {
                      defaultValue: 'Planın ({{plan}}) vitrin limitine ulaştı.',
                      plan: purchase.plan,
                    }),
                  )
                }
              >
                {t('upgrade_plan', 'Planı Yükselt')}
              </Button>
            </>
          }
        >
          <p className="text-base text-text-secondary">
            {t('upgrade_plan_showcase_limit_desc', {
              defaultValue:
                'Mevcut {{plan}} planın aynı anda en fazla {{max}} aktif vitrin ilanına izin veriyor (Şu an aktif: {{current}}). Daha fazla ilanı vitrine çıkarmak için üyelik planını yükseltebilirsin.',
              plan: purchase.plan,
              max: purchase.maxShowcaseSlots,
              current: purchase.activeShowcaseCount,
            })}
          </p>
        </Modal>
      );
    }

    if (!listingId || listingError || !listing) {
      return (
        <Modal
          isOpen
          onClose={onClose}
          title={t('something_went_wrong', 'Bir şeyler ters gitti')}
          size="sm"
          footer={
            <Button variant="soft" onClick={onClose}>
              {t('close', 'Kapat')}
            </Button>
          }
        >
          <p className="text-base text-text-secondary">
            {listingError || t('failed_to_load_listing_info', 'İlan bilgileri yüklenemedi.')}
          </p>
        </Modal>
      );
    }

    return (
      <Modal
        isOpen
        onClose={onClose}
        title={title}
        description={t(step.hintKey, step.hint)}
        size="lg"
        footer={<StepFooter purchase={purchase} />}
      >
        <PurchaseProgress currentStep={currentStep} />

        <StepBody purchase={purchase} title={resolvedTitle} isExtension={isExtension} onClose={onClose} />
      </Modal>
    );
  };

  return (
    <>
      {isOpen ? renderModalContent() : null}
      {purchase.showSuccessNotification && (
        <ShowcaseSuccessModal
          isOpen
          onClose={() => {
            purchase.closeSuccess();
            onSuccess?.();
            onClose?.();
          }}
          listingId={listingId}
          listingTitle={successSummary?.title ?? resolvedTitle}
          days={successSummary?.days ?? purchase.days}
          pricePaid={successSummary?.pricePaid ?? purchase.totalCost}
          isExtension={isExtension}
        />
      )}
      {purchase.showUpgradeModal && (
        <PremiumUpgradeModal isOpen onClose={purchase.closeUpgrade} featureHint={purchase.upgradeHint} />
      )}
    </>
  );
};

export default ShowcaseModal;
