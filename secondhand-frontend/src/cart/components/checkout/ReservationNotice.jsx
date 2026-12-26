import { useTranslation } from 'react-i18next';
import { Clock } from 'lucide-react';

const WARNING_SECONDS = 180;

const formatTimer = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** Says how long the cart's items are held for the buyer and, near the end, what happens when time runs out. */
const ReservationNotice = ({ secondsLeft }) => {
  const { t } = useTranslation();
  const isEnding = secondsLeft < WARNING_SECONDS;

  return (
    <p
      role="timer"
      className={`flex items-start gap-1.5 text-sm tabular-nums ${isEnding ? 'font-medium text-status-warning-text' : 'text-text-secondary'}`}
    >
      <Clock className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
      <span>
        {t('checkout_reservation_left', {
          defaultValue: 'Ürünler {{time}} daha senin için ayrıldı.',
          time: formatTimer(secondsLeft),
        })}
        {isEnding && ` ${t('checkout_reservation_ending', 'Süre dolunca başkaları da satın alabilir.')}`}
      </span>
    </p>
  );
};

export default ReservationNotice;
