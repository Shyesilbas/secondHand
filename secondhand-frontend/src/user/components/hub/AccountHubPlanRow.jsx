import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Alert from '../../../common/components/ui/Alert.jsx';
import Button from '../../../common/components/ui/Button.jsx';
import Modal from '../../../common/components/ui/Modal.jsx';
import PremiumUpgradeModal from '../../../common/components/ui/PremiumUpgradeModal.jsx';
import { DAY_MS } from '../../../common/constants/time.js';
import { formatDate } from '../../../common/formatters.js';
import { usePlan } from '../../../common/hooks/usePlan.js';
import { useMyShowcases } from '../../../showcase/hooks/useMyShowcases.js';

const EXPIRY_WARNING_DAYS = 3;

/** Membership in one line: what is used today, when it ends, and the one change that makes sense now. */
const AccountHubPlanRow = ({ userId }) => {
  const { t } = useTranslation();
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const {
    isPremium,
    expirationDate,
    dailyAuraUsage,
    dailyAuraLimit,
    maxShowcaseSlots,
    autoRenew,
    cancelSubscription,
    isCancelling,
    toggleAutoRenew,
    isTogglingAutoRenew,
  } = usePlan();
  const { showcases } = useMyShowcases(userId);

  const now = Date.now();
  const activeShowcases = (showcases || []).filter((s) => new Date(s.endDate).getTime() > now).length;
  const daysLeft = isPremium && expirationDate ? (new Date(expirationDate).getTime() - now) / DAY_MS : null;
  const isExpiringSoon = daysLeft != null && daysLeft > 0 && daysLeft <= EXPIRY_WARNING_DAYS;

  let renewal = null;
  if (isPremium && expirationDate) {
    const date = formatDate(expirationDate);
    renewal = autoRenew
      ? t('hub_plan_renews', { defaultValue: '{{date}} tarihinde yenilenir.', date })
      : t('hub_plan_ends', { defaultValue: '{{date}} tarihinde biter, otomatik yenileme kapalı.', date });
  }

  let action;
  if (!isPremium) {
    action = (
      <Button variant="soft" size="lg" onClick={() => setShowUpgrade(true)}>
        {t('upgrade_to_premium_action', "Premium'a geç")}
      </Button>
    );
  } else if (autoRenew) {
    action = (
      <Button variant="danger" size="lg" onClick={() => setConfirmCancel(true)} disabled={isCancelling}>
        {isCancelling ? t('processing_progress', 'İşleniyor…') : t('cancel_subscription', 'Aboneliği İptal Et')}
      </Button>
    );
  } else {
    action = (
      <Button variant="soft" size="lg" onClick={() => toggleAutoRenew(true)} disabled={isTogglingAutoRenew}>
        {isTogglingAutoRenew ? t('enabling', 'Etkinleştiriliyor...') : t('reactivate', 'Yeniden Etkinleştir')}
      </Button>
    );
  }

  return (
    <section className="space-y-5 border-y border-border-light py-7">
      {isExpiringSoon && (
        <Alert
          type="warning"
          message={`${t('your_membership_expires_soon')} — ${t('expires_on', { date: formatDate(expirationDate) })}${!autoRenew ? ` ${t('auto_renew_off_warning')}` : ''}`}
          action={
            <Button variant="secondary" size="sm" onClick={() => setShowUpgrade(true)}>
              {t('renew', 'Yenile')}
            </Button>
          }
        />
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-10">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight text-text-primary">
            {isPremium ? t('hub_plan_premium', 'Premium üyelik') : t('hub_plan_standard', 'Standart üyelik')}
          </h2>
          <p className="mt-1 text-base tabular-nums text-text-tertiary">
            {t('hub_plan_usage', {
              defaultValue:
                'Bugün {{used}} / {{limit}} Aura mesajı kullandın, {{active}} / {{slots}} vitrin hakkın dolu.',
              used: dailyAuraUsage,
              limit: dailyAuraLimit,
              active: activeShowcases,
              slots: maxShowcaseSlots,
            })}
            {renewal && ` ${renewal}`}
          </p>
        </div>
        <div className="shrink-0">{action}</div>
      </div>

      <PremiumUpgradeModal isOpen={showUpgrade} onClose={() => setShowUpgrade(false)} />
      <Modal
        isOpen={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        title={t('cancel_subscription', 'Aboneliği İptal Et')}
        size="sm"
        footer={
          <>
            <Button variant="soft" onClick={() => setConfirmCancel(false)}>
              {t('give_up', 'Vazgeç')}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirmCancel(false);
                cancelSubscription();
              }}
            >
              {t('cancel_subscription', 'Aboneliği İptal Et')}
            </Button>
          </>
        }
      >
        <p className="text-base text-text-secondary">{t('confirm_cancel_subscription')}</p>
      </Modal>
    </section>
  );
};

export default AccountHubPlanRow;
