import { DAY_MS } from '../../common/constants/time.js';

// Starting text for the message the user reads in the banner and the email, per reason category.
// Admins edit it before sending; COMPLAINT_DECISION is set only by the complaint flow.
export const SANCTION_REASONS = Object.freeze([
  'HARASSMENT',
  'FRAUD_RISK',
  'OFF_PLATFORM_TRADING',
  'PROHIBITED_LISTING',
  'PAYMENT_ABUSE',
  'SPAM',
  'POLICY_VIOLATION',
  'OTHER',
]);

export const SANCTION_MESSAGE_TEMPLATES = Object.freeze({
  HARASSMENT: 'Diğer kullanıcılara hakaret veya taciz içeren mesajlar gönderdiğiniz tespit edildi.',
  FRAUD_RISK:
    'Hesabınızda dolandırıcılık şüphesi taşıyan işlemler tespit edildi. İnceleme süresince bazı işlemleriniz kısıtlandı.',
  OFF_PLATFORM_TRADING: 'Kullanıcıları platform dışında ödeme veya iletişime yönlendirdiğiniz tespit edildi.',
  PROHIBITED_LISTING: 'Kurallarımıza aykırı ilan yayınladığınız tespit edildi.',
  PAYMENT_ABUSE: 'Ödeme veya iade süreçlerinin kötüye kullanıldığı tespit edildi.',
  SPAM: 'Çok sayıda kullanıcıya istenmeyen veya tekrarlayan mesaj gönderdiğiniz tespit edildi.',
  POLICY_VIOLATION: 'Kullanım koşullarımıza aykırı davranış tespit edildi.',
  OTHER: '',
});

export const RESTRICTED_ACTIONS = Object.freeze(['SEND_MESSAGE', 'CREATE_LISTING', 'MAKE_OFFER', 'CHECKOUT']);

export const SANCTION_DURATIONS = Object.freeze([1, 3, 7, 30]);

const pad = (n) => String(n).padStart(2, '0');

/** The backend takes a zone-less LocalDateTime; send the admin's local wall time. */
export const toLocalIso = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;

/** `duration` is a day count as a string, 'custom' (uses `customEnd`) or 'permanent'. */
export const resolveEnd = (duration, customEnd) => {
  if (duration === 'permanent') return null;
  if (duration === 'custom') return customEnd ? new Date(customEnd) : undefined;
  return new Date(Date.now() + Number(duration) * DAY_MS);
};
