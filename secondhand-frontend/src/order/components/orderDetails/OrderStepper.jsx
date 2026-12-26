import { useTranslation } from 'react-i18next';
import { formatShortDate } from '../../../common/formatters.js';
import { ORDER_STATUSES as S } from '../../constants/orderUiConstants.js';

const STEPS = {
  SAFE_MEETUP: [
    { key: S.PENDING, labelKey: 'order_status_pending', label: 'Beklemede' },
    { key: S.MEETUP_PENDING, labelKey: 'order_status_meetup_pending', label: 'Buluşma bekleniyor' },
    {
      key: S.HANDOVER_CONFIRMED,
      labelKey: 'order_status_handover_confirmed',
      label: 'Teslimat doğrulandı',
      date: (o) => o.meetupVerifiedAt,
    },
    { key: S.COMPLETED, labelKey: 'order_status_completed', label: 'Tamamlandı', date: (o) => o.completedAt },
  ],
  CARGO: [
    { key: S.CONFIRMED, labelKey: 'order_status_confirmed', label: 'Onaylandı' },
    { key: S.PROCESSING, labelKey: 'order_status_processing', label: 'Hazırlanıyor' },
    {
      key: S.SHIPPED,
      labelKey: 'order_status_shipped',
      label: 'Kargoya verildi',
      date: (o) => o.shipping?.inTransitAt,
    },
    {
      key: S.DELIVERED,
      labelKey: 'order_status_delivered',
      label: 'Teslim edildi',
      date: (o) => o.shipping?.deliveredAt,
    },
    { key: S.COMPLETED, labelKey: 'order_status_completed', label: 'Tamamlandı', date: (o) => o.completedAt },
  ],
};

/** Progress bars on the status panel; dates only where the backend records one. Phones show the bars alone. */
const OrderStepper = ({ order }) => {
  const { t } = useTranslation();
  const steps = order.deliveryMethod === 'SAFE_MEETUP' ? STEPS.SAFE_MEETUP : STEPS.CARGO;
  // A locked code entry is still the meetup step; a cargo order that is not confirmed yet has no step.
  const position = order.status === S.VERIFICATION_LOCKED ? S.MEETUP_PENDING : order.status;
  const currentIndex = steps.findIndex((step) => step.key === position);

  return (
    <ol className="flex gap-2" aria-label={t('order_progress', 'Sipariş adımları')}>
      {steps.map((step, index) => {
        const isReached = index <= currentIndex;
        const isCurrent = index === currentIndex;
        const date = isReached ? step.date?.(order) : null;
        return (
          <li key={step.key} className="min-w-0 flex-1" aria-current={isCurrent ? 'step' : undefined}>
            <span
              className={`block h-1 rounded-full ${isReached ? 'bg-text-primary' : 'bg-text-primary/15'}`}
              aria-hidden
            />
            <span
              className={`sr-only text-sm sm:not-sr-only sm:mt-3 sm:block ${isCurrent ? 'font-semibold text-text-primary' : isReached ? 'font-medium text-text-primary' : 'font-medium text-text-secondary'}`}
            >
              {t(step.labelKey, step.label)}
            </span>
            {date && (
              <span className="hidden text-sm tabular-nums text-text-secondary sm:block">{formatShortDate(date)}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
};

export default OrderStepper;
