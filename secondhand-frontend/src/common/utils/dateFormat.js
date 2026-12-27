import i18n from '../../i18n.js';
import { activeLocale } from './locale.js';

const TIME_ZONE = 'Europe/Istanbul';

/** Every date on screen is formatted here, in the language on screen. */

const toDate = (value) => {
  if (value == null || value === '') return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'string' && value.includes('/')) {
    const [day, month, year] = value.split('/');
    const parsed = new Date(year, month - 1, day);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const formatDate = (value, locale = activeLocale()) => {
  const d = toDate(value);
  if (!d) return '';
  return d.toLocaleDateString(locale);
};

export const formatDateTime = (value, locale = activeLocale()) => {
  const d = toDate(value);
  if (!d) return '';
  return d.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: TIME_ZONE,
  });
};

/** Örn. 08 May 2025 */
export const formatShortDate = (value, locale = activeLocale()) => {
  const d = toDate(value);
  if (!d) return '';
  return d.toLocaleDateString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

/** Kısa tarih + saat */
export const formatShortDateTime = (value, locale = activeLocale()) => {
  const d = toDate(value);
  if (!d) return '';
  return d.toLocaleString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

/** Uzun tarih (yorumlar / siparişler) */
export const formatLongDate = (value, locale = activeLocale()) => {
  const d = toDate(value);
  if (!d) return '';
  return d.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

/** 14:05 */
export const formatTime = (value, locale = activeLocale()) => {
  const d = toDate(value);
  if (!d) return '';
  return d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TIME_ZONE });
};

/** 8 Mayıs 2025, 14:05 */
export const formatLongDateTime = (value, locale = activeLocale()) => {
  const d = toDate(value);
  if (!d) return '';
  const date = d.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: TIME_ZONE });
  return `${date}, ${formatTime(d, locale)}`;
};

/** 8 May; for chart labels and lists where the year is clear */
export const formatDayMonth = (value, locale = activeLocale()) => {
  const d = toDate(value);
  if (!d) return '';
  return d.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
};

/** Calendar day in the marketplace time zone (YYYY-MM-DD), so grouping does not drift with the browser zone. */
export const dayKey = (value) => {
  const d = toDate(value);
  if (!d) return '';
  return d.toLocaleDateString('en-CA', { timeZone: TIME_ZONE });
};

/** Ay + Yıl (örn. Mayıs 2025) */
export const formatMonthYear = (value, locale = activeLocale()) => {
  const d = toDate(value);
  if (!d) return '';
  return d.toLocaleDateString(locale, {
    month: 'long',
    year: 'numeric',
  });
};

/** Aynı gün ise saat, aynı yıl ise gün+ay, aksi halde gün+ay+yıl */
export const formatSmartEmailDate = (value, locale = activeLocale()) => {
  const d = toDate(value);
  if (!d) return '';
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  if (sameDay) {
    return d.toLocaleTimeString(locale, {
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
};

export const formatBirthdateInput = (value) => {
  if (!value) return '';
  const cleaned = String(value).replace(/\D/g, '');
  if (cleaned.length <= 2) return cleaned;
  if (cleaned.length <= 4) return `${cleaned.slice(0, 2)}/${cleaned.slice(2)}`;
  return `${cleaned.slice(0, 2)}/${cleaned.slice(2, 4)}/${cleaned.slice(4, 8)}`;
};

export const formatRelativeTime = (value, locale = activeLocale()) => {
  const d = toDate(value);
  if (!d) return '';
  const diffSec = Math.round((d.getTime() - Date.now()) / 1000);
  const absSec = Math.abs(diffSec);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  if (absSec < 60) return rtf.format(diffSec, 'second');
  const diffMin = Math.round(diffSec / 60);
  if (Math.abs(diffMin) < 60) return rtf.format(diffMin, 'minute');
  const diffHour = Math.round(diffMin / 60);
  if (Math.abs(diffHour) < 24) return rtf.format(diffHour, 'hour');
  const diffDay = Math.round(diffHour / 24);
  if (Math.abs(diffDay) < 30) return rtf.format(diffDay, 'day');
  const diffMonth = Math.round(diffDay / 30);
  if (Math.abs(diffMonth) < 12) return rtf.format(diffMonth, 'month');
  return rtf.format(Math.round(diffDay / 365), 'year');
};

/** Narrow age for dense lists: "5 dk", "3 sa", "2 g", then the day. */
export const formatCompactAge = (value) => {
  const d = toDate(value);
  if (!d) return '';
  const minutes = Math.floor((Date.now() - d.getTime()) / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (minutes < 1) return i18n.t('time_just_now', 'Az önce');
  if (minutes < 60) return i18n.t('time_minutes_short', '{{n}} dk', { n: minutes });
  if (hours < 24) return i18n.t('time_hours_short', '{{n}} sa', { n: hours });
  if (days < 7) return i18n.t('time_days_short', '{{n}} g', { n: days });
  return formatDayMonth(d);
};
