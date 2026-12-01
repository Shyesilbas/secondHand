// Audit actions are written as ACTION or ACTION:DETAIL (for example COMPLAINT_SANCTION_WARNING,
// USER_STATUS_CHANGE:BLOCKED); the first matching prefix names the action.
const ACTION_LABELS = [
  ['COMPLAINT_SANCTION_', 'Yaptırım uygulandı'],
  ['COMPLAINT_DISMISSED', 'Şikayet reddedildi'],
  ['APPEAL_APPROVED', 'İtiraz onaylandı'],
  ['APPEAL_REJECTED', 'İtiraz reddedildi'],
  ['USER_STATUS_CHANGE', 'Hesap durumu değişti'],
  ['USER_RESTRICTIONS_UPDATE', 'Kısıtlamalar değişti'],
  ['USER_SANCTION_APPLIED', 'Kısıtlama uygulandı'],
  ['USER_SANCTION_REQUESTED', 'Hesap kapatma onaya gönderildi'],
  ['USER_SANCTION_APPROVED', 'Hesap kapatma onaylandı'],
  ['USER_SANCTION_REJECTED', 'Hesap kapatma reddedildi'],
  ['USER_SANCTION_WITHDRAWN', 'Hesap kapatma talebi geri çekildi'],
  ['ADMIN_TASK_SLA_ESCALATED', 'Yanıt süresi doldu, öncelik ACİL yapıldı'],
  ['USER_SANCTION_EXPIRED_PENDING', 'Onay beklerken süresi doldu, uygulanmadı'],
  ['USER_SANCTION_UPDATED', 'Kısıtlama süresi değişti'],
  ['USER_SANCTION_LIFTED', 'Kısıtlama kaldırıldı'],
  ['USER_SESSIONS_REVOKED', 'Oturumlar kapatıldı'],
  ['LISTING_DEACTIVATED', 'İlan pasife alındı'],
  ['SUPPORT_REQUEST_RESOLVED', 'Yardım talebi yanıtlandı'],
  ['ADMIN_TASK_ASSIGNED', 'Görev atandı'],
  ['ADMIN_TASK_CLOSED', 'Görev kapatıldı'],
];

const actionKey = (action = '') => ACTION_LABELS.find(([prefix]) => action.startsWith(prefix));

/** Turkish name of an admin audit action; an unknown action falls back to its code. */
export const auditActionLabel = (t, action) => {
  const match = actionKey(action);
  return match ? t(`admin_audit_action_${match[0].replace(/_$/, '')}`, match[1]) : action || '-';
};

/**
 * An ADMIN_ACTION audit row stores `ACTION | target=<type>:<id> | reason=...` in its details;
 * other rows keep free text, returned as `text`.
 */
export const parseAuditDetails = (details) => {
  if (!details) return { action: null, target: null, reason: null, text: null };
  const parts = details.split(' | ');
  const field = (name) => parts.find((p) => p.startsWith(`${name}=`))?.slice(name.length + 1) || null;
  if (parts.length > 1 && /^[A-Z_]+(:.*)?$/.test(parts[0])) {
    return { action: parts[0], target: field('target'), reason: field('reason'), text: null };
  }
  return { action: null, target: null, reason: null, text: details };
};
