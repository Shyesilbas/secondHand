import { formatDateTime } from '../../common/utils/dateFormat.js';
import { formatCurrency } from '../../common/formatters.js';

export const fmtDateTime = (value) => (value ? formatDateTime(value) || '-' : '-');

export const fmtMoney = (value, currency = 'TRY') =>
  value === null || value === undefined ? '-' : formatCurrency(value, currency);

export const fullName = (name, surname) => [name, surname].filter(Boolean).join(' ') || '-';

/** Remaining time until `dueAt` for a live task, or null once it is closed or has no deadline. */
export const remainingSla = (t, dueAt, status) => {
  if (!dueAt || status === 'CLOSED' || status === 'EXPIRED_TO_AI' || status === 'RESOLVED') return null;
  const diffMs = new Date(dueAt).getTime() - Date.now();
  if (Number.isNaN(diffMs)) return null;
  if (diffMs <= 0) return { overdue: true, text: t('admin_sla_overdue', 'Süre doldu') };
  const mins = Math.ceil(diffMs / 60000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return {
    overdue: false,
    text:
      h > 0
        ? t('admin_sla_hours', '{{h}} sa {{m}} dk kaldı', { h, m })
        : t('admin_sla_minutes', '{{m}} dk kaldı', { m }),
  };
};
