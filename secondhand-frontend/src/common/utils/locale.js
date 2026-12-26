import i18n from '../../i18n.js';

const LOCALES = Object.freeze({ tr: 'tr-TR', en: 'en-US' });

/** BCP 47 locale of the language on screen; the default of every date and count formatter. */
export const activeLocale = () => (i18n.language?.startsWith('en') ? LOCALES.en : LOCALES.tr);

/** Turkish casing rules (i/İ, ı/I) for matching and sorting listing content, whatever the UI language is. */
export const CONTENT_LOCALE = LOCALES.tr;

/** Count, mileage, amount without currency: "12.500" in Turkish, "12,500" in English. */
export const formatNumber = (value, options) => Number(value || 0).toLocaleString(activeLocale(), options);

/** Percentage from a 0-100 number: "%12,5" in Turkish, "12.5%" in English. */
export const formatPercent = (value, maximumFractionDigits = 0) =>
  (Number(value || 0) / 100).toLocaleString(activeLocale(), { style: 'percent', maximumFractionDigits });
