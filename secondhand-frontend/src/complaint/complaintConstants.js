import { MINUTE_MS } from '../common/constants/time.js';

export const COMPLAINT_DEFAULTS = Object.freeze({
  MIN_DESCRIPTION_LENGTH: 10,
  MAX_DESCRIPTION_LENGTH: 500,
  MAX_APPEAL_LENGTH: 1000,
  MIN_APPEAL_LENGTH: 10,
  // Mirrors app.moderation.max-evidence-images on the backend.
  MAX_EVIDENCE_IMAGES: 3,
  STALE_TIME_MS: 5 * MINUTE_MS,
  GC_TIME_MS: 15 * MINUTE_MS,
  RESTRICTION_STALE_TIME_MS: MINUTE_MS,
});

export const COMPLAINT_TABS = Object.freeze({
  FILED: 'filed',
  RECEIVED: 'received',
});

/** [i18n key, default label] pairs; backend enums are the keys. */
export const COMPLAINT_REASON_LABELS = Object.freeze({
  INAPPROPRIATE_CONTENT: ['complaint_reason_inappropriate_content', 'Uygunsuz içerik'],
  HARASSMENT: ['complaint_reason_harassment', 'Taciz / Hakaret'],
  SCAM_FRAUD: ['complaint_reason_scam_fraud', 'Dolandırıcılık / Sahte ilan'],
  FALSE_ADVERTISING: ['complaint_reason_false_advertising', 'Yanıltıcı ilan'],
  COPYRIGHT_VIOLATION: ['complaint_reason_copyright_violation', 'Telif hakkı ihlali'],
  SPAM: ['complaint_reason_spam', 'Spam'],
  OTHER: ['complaint_reason_other', 'Diğer'],
});

export const COMPLAINT_STATUS_LABELS = Object.freeze({
  PENDING: ['complaint_status_pending', 'İnceleme bekliyor'],
  INVESTIGATING: ['complaint_status_investigating', 'İnceleniyor'],
  RESOLVED: ['complaint_status_resolved', 'Haklı bulundu'],
  DISMISSED: ['complaint_status_dismissed', 'Reddedildi'],
});

export const COMPLAINT_STATUS_TONES = Object.freeze({
  PENDING: 'warning',
  INVESTIGATING: 'warning',
  RESOLVED: 'success',
  DISMISSED: 'neutral',
});

export const PENALTY_LABELS = Object.freeze({
  NONE: ['penalty_none', 'Yaptırım yok'],
  WARNING: ['penalty_warning', 'Resmi uyarı'],
  LISTING_SUSPENDED: ['penalty_listing_suspended', 'İlan askıya alındı'],
  TEMP_BAN_7_DAYS: ['penalty_temp_ban', '7 günlük kısıtlama'],
  PERM_BAN: ['penalty_perm_ban', 'Kalıcı yasaklama'],
});

export const VIOLATION_LABELS = Object.freeze({
  HARASSMENT: ['violation_harassment', 'Taciz veya hakaret'],
  OFF_PLATFORM_TRADING: ['violation_off_platform', 'Platform dışı ticaret'],
  SCAM_FRAUD: ['violation_scam', 'Dolandırıcılık'],
  INAPPROPRIATE_CONTENT: ['violation_inappropriate', 'Uygunsuz içerik'],
  FALSE_ADVERTISING: ['violation_false_advertising', 'Yanıltıcı ilan'],
  NONE: ['violation_none', 'İhlal yok'],
  MALICIOUS_REPORT: ['violation_malicious_report', 'Kötü niyetli şikayet'],
});

export const APPEAL_STATUS_LABELS = Object.freeze({
  PENDING: ['appeal_status_pending', 'İtiraz inceleniyor'],
  APPROVED: ['appeal_status_approved', 'İtiraz onaylandı'],
  REJECTED: ['appeal_status_rejected', 'İtiraz reddedildi'],
});

export const labelOf = (map, value, t) => {
  const entry = map[value];
  return entry ? t(entry[0], entry[1]) : value || '';
};
