import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MINUTE_MS } from '../../../common/constants/time.js';
import { ORDER_TIME } from '../../constants/orderUiConstants.js';

const toneOf = (leftMs) => {
  if (leftMs <= ORDER_TIME.SHIP_DEADLINE_URGENT_MS) return 'font-semibold text-status-error-text';
  if (leftMs <= ORDER_TIME.SHIP_DEADLINE_WARNING_MS) return 'font-semibold text-status-warning-text';
  return 'text-text-secondary';
};

/** Counts down to the backend `shipDeadline`; the scheduler cancels the order after it. */
const ShipDeadline = ({ deadline, className = '' }) => {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), MINUTE_MS);
    return () => clearInterval(id);
  }, []);

  const leftMs = new Date(deadline).getTime() - now;
  const totalMinutes = Math.floor(leftMs / MINUTE_MS);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  let text;
  if (leftMs <= 0) text = t('orders_ui_ship_time_expired', 'Kargolama süresi doldu, sipariş iptal ediliyor');
  else if (hours > 0)
    text = t('orders_ui_ship_time_left', {
      defaultValue: 'Kargolamak için kalan süre: {{hours}} sa {{minutes}} dk',
      hours,
      minutes,
    });
  else
    text = t('orders_ui_ship_time_left_minutes', {
      defaultValue: 'Kargolamak için kalan süre: {{minutes}} dk',
      minutes,
    });

  return <p className={`tabular-nums ${toneOf(leftMs)} ${className}`}>{text}</p>;
};

export default ShipDeadline;
