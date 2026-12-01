import { formatMonetaryAmountsInText } from '../common/formatters.js';

export const EMAIL_TYPES = {
  VERIFICATION: 'VERIFICATION',
  VERIFICATION_CODE: 'VERIFICATION_CODE',
  PASSWORD_RESET: 'PASSWORD_RESET',
  WELCOME: 'WELCOME',
  PHONE_UPDATE: 'PHONE_UPDATE',
  NOTIFICATION: 'NOTIFICATION',
  OFFER_RECEIVED: 'OFFER_RECEIVED',
  OFFER_COUNTER_RECEIVED: 'OFFER_COUNTER_RECEIVED',
  OFFER_ACCEPTED: 'OFFER_ACCEPTED',
  OFFER_REJECTED: 'OFFER_REJECTED',
  OFFER_EXPIRED: 'OFFER_EXPIRED',
  OFFER_COMPLETED: 'OFFER_COMPLETED',
  PROMOTIONAL: 'PROMOTIONAL',
  PAYMENT_VERIFICATION: 'PAYMENT_VERIFICATION',
  PAYMENT_SUCCESS: 'PAYMENT_SUCCESS',
  PAYMENT_RECEIPT: 'PAYMENT_RECEIPT',
  AGREEMENT_UPDATED: 'AGREEMENT_UPDATED',
  AGREEMENT_UPDATE: 'AGREEMENT_UPDATE',
  SYSTEM: 'SYSTEM',
  PLATFORM_ANNOUNCEMENT: 'PLATFORM_ANNOUNCEMENT',
  ORDER_CONFIRMATION: 'ORDER_CONFIRMATION',
  ORDER_CANCELLED: 'ORDER_CANCELLED',
  ORDER_COMPLETED: 'ORDER_COMPLETED',
  ORDER_REFUNDED: 'ORDER_REFUNDED',
  SALE_NOTIFICATION: 'SALE_NOTIFICATION',
  MEMBERSHIP_ACTIVATED: 'MEMBERSHIP_ACTIVATED',
  MEMBERSHIP_UPGRADE: 'MEMBERSHIP_UPGRADE',
  GREAT_SELLER: 'GREAT_SELLER',
  PRICE_CHANGE: 'PRICE_CHANGE',
  NEW_LISTING: 'NEW_LISTING',
  NEW_LISTING_NOTIFICATION: 'NEW_LISTING_NOTIFICATION',
  AUDIT_ALERT: 'AUDIT_ALERT',
  COMPLAINT_SUBMITTED: 'COMPLAINT_SUBMITTED',
  COMPLAINT_RESOLVED: 'COMPLAINT_RESOLVED',
  COMPLAINT_DISMISSED: 'COMPLAINT_DISMISSED',
  MODERATION_WARNING: 'MODERATION_WARNING',
  MODERATION_LISTING_SUSPENDED: 'MODERATION_LISTING_SUSPENDED',
  MODERATION_TEMP_BAN: 'MODERATION_TEMP_BAN',
  MODERATION_PERM_BAN: 'MODERATION_PERM_BAN',
  MODERATION_APPEAL_OUTCOME: 'MODERATION_APPEAL_OUTCOME',
  SANCTION_APPLIED: 'SANCTION_APPLIED',
  SANCTION_UPDATED: 'SANCTION_UPDATED',
  SANCTION_LIFTED: 'SANCTION_LIFTED',
  SANCTION_EXPIRED: 'SANCTION_EXPIRED'
};

export const EmailDto = (data) => ({
  id: data.id || null,
  recipientEmail: data.recipientEmail || '',
  senderEmail: data.senderEmail || '',
  subject: data.subject || '',
  content: data.content || '',
  emailType: data.emailType || EMAIL_TYPES.SYSTEM,
  sentAt: data.sentAt || null,
  createdAt: data.createdAt || null,
  isRead: data.isRead || false
});

export const EMAIL_TYPE_LABELS = {
  [EMAIL_TYPES.VERIFICATION]: 'Doğrulama Kodu',
  [EMAIL_TYPES.VERIFICATION_CODE]: 'Doğrulama Kodu',
  [EMAIL_TYPES.PASSWORD_RESET]: 'Şifre Sıfırlama',
  [EMAIL_TYPES.WELCOME]: 'Hoş Geldiniz',
  [EMAIL_TYPES.PHONE_UPDATE]: 'Telefon Güncelleme',
  [EMAIL_TYPES.NOTIFICATION]: 'Bildirim',
  [EMAIL_TYPES.OFFER_RECEIVED]: 'Yeni Teklif Geldi',
  [EMAIL_TYPES.OFFER_COUNTER_RECEIVED]: 'Karşı Teklif',
  [EMAIL_TYPES.OFFER_ACCEPTED]: 'Teklif Kabul Edildi',
  [EMAIL_TYPES.OFFER_REJECTED]: 'Teklif Reddedildi',
  [EMAIL_TYPES.OFFER_EXPIRED]: 'Teklif Zaman Aşımı',
  [EMAIL_TYPES.OFFER_COMPLETED]: 'Teklif Tamamlandı',
  [EMAIL_TYPES.PROMOTIONAL]: 'Kampanya / Tanıtım',
  [EMAIL_TYPES.PAYMENT_VERIFICATION]: 'Ödeme 2FA Onayı',
  [EMAIL_TYPES.PAYMENT_SUCCESS]: 'Ödeme Alındısı',
  [EMAIL_TYPES.PAYMENT_RECEIPT]: 'Ödeme Makbuzu',
  [EMAIL_TYPES.AGREEMENT_UPDATED]: 'Sözleşme Güncellemesi',
  [EMAIL_TYPES.AGREEMENT_UPDATE]: 'Sözleşme Güncellemesi',
  [EMAIL_TYPES.SYSTEM]: 'Sistem Bildirimi',
  [EMAIL_TYPES.PLATFORM_ANNOUNCEMENT]: 'Platform Duyurusu',
  [EMAIL_TYPES.ORDER_CONFIRMATION]: 'Sipariş Onayı',
  [EMAIL_TYPES.ORDER_CANCELLED]: 'Sipariş İptali',
  [EMAIL_TYPES.ORDER_COMPLETED]: 'Sipariş Tamamlandı',
  [EMAIL_TYPES.ORDER_REFUNDED]: 'Sipariş İadesi',
  [EMAIL_TYPES.SALE_NOTIFICATION]: 'Ürün Satıldı (Satıcı)',
  [EMAIL_TYPES.MEMBERSHIP_ACTIVATED]: 'Premium Üyelik',
  [EMAIL_TYPES.MEMBERSHIP_UPGRADE]: 'Premium Üyelik',
  [EMAIL_TYPES.GREAT_SELLER]: 'Great Seller Rozeti',
  [EMAIL_TYPES.PRICE_CHANGE]: 'Fiyat Düşüş Fırsatı',
  [EMAIL_TYPES.NEW_LISTING]: 'Yeni İlan Bildirimi',
  [EMAIL_TYPES.NEW_LISTING_NOTIFICATION]: 'Yeni İlan Bildirimi',
  [EMAIL_TYPES.AUDIT_ALERT]: 'Güvenlik Uyarısı',
  [EMAIL_TYPES.COMPLAINT_SUBMITTED]: 'Şikayet Alındı',
  [EMAIL_TYPES.COMPLAINT_RESOLVED]: 'Şikayet Sonuçlandı',
  [EMAIL_TYPES.COMPLAINT_DISMISSED]: 'Şikayet Kapatıldı',
  [EMAIL_TYPES.MODERATION_WARNING]: 'Topluluk İhtarı',
  [EMAIL_TYPES.MODERATION_LISTING_SUSPENDED]: 'İlan Askıya Alındı',
  [EMAIL_TYPES.MODERATION_TEMP_BAN]: 'Hesap Kısıtlaması',
  [EMAIL_TYPES.MODERATION_PERM_BAN]: 'Hesap Kapatıldı',
  [EMAIL_TYPES.MODERATION_APPEAL_OUTCOME]: 'İtiraz Sonucu',
  [EMAIL_TYPES.SANCTION_APPLIED]: 'Hesap Kısıtlaması',
  [EMAIL_TYPES.SANCTION_UPDATED]: 'Kısıtlama Güncellendi',
  [EMAIL_TYPES.SANCTION_LIFTED]: 'Kısıtlama Kaldırıldı',
  [EMAIL_TYPES.SANCTION_EXPIRED]: 'Kısıtlama Sona Erdi'
};

export const EMAIL_TYPE_BADGE_VARIANTS = {
  [EMAIL_TYPES.VERIFICATION]: 'warning',
  [EMAIL_TYPES.VERIFICATION_CODE]: 'warning',
  [EMAIL_TYPES.PASSWORD_RESET]: 'error',
  [EMAIL_TYPES.WELCOME]: 'success',
  [EMAIL_TYPES.PHONE_UPDATE]: 'warning',
  [EMAIL_TYPES.NOTIFICATION]: 'neutral',
  [EMAIL_TYPES.OFFER_RECEIVED]: 'neutral',
  [EMAIL_TYPES.OFFER_COUNTER_RECEIVED]: 'neutral',
  [EMAIL_TYPES.OFFER_ACCEPTED]: 'success',
  [EMAIL_TYPES.OFFER_REJECTED]: 'error',
  [EMAIL_TYPES.OFFER_EXPIRED]: 'neutral',
  [EMAIL_TYPES.OFFER_COMPLETED]: 'success',
  [EMAIL_TYPES.PROMOTIONAL]: 'neutral',
  [EMAIL_TYPES.PAYMENT_VERIFICATION]: 'warning',
  [EMAIL_TYPES.PAYMENT_SUCCESS]: 'success',
  [EMAIL_TYPES.PAYMENT_RECEIPT]: 'success',
  [EMAIL_TYPES.AGREEMENT_UPDATED]: 'neutral',
  [EMAIL_TYPES.AGREEMENT_UPDATE]: 'neutral',
  [EMAIL_TYPES.SYSTEM]: 'neutral',
  [EMAIL_TYPES.PLATFORM_ANNOUNCEMENT]: 'info',
  [EMAIL_TYPES.ORDER_CONFIRMATION]: 'success',
  [EMAIL_TYPES.ORDER_CANCELLED]: 'error',
  [EMAIL_TYPES.ORDER_COMPLETED]: 'success',
  [EMAIL_TYPES.ORDER_REFUNDED]: 'warning',
  [EMAIL_TYPES.SALE_NOTIFICATION]: 'success',
  [EMAIL_TYPES.MEMBERSHIP_ACTIVATED]: 'neutral',
  [EMAIL_TYPES.MEMBERSHIP_UPGRADE]: 'neutral',
  [EMAIL_TYPES.GREAT_SELLER]: 'success',
  [EMAIL_TYPES.PRICE_CHANGE]: 'neutral',
  [EMAIL_TYPES.NEW_LISTING]: 'neutral',
  [EMAIL_TYPES.NEW_LISTING_NOTIFICATION]: 'neutral',
  [EMAIL_TYPES.AUDIT_ALERT]: 'error',
  [EMAIL_TYPES.COMPLAINT_SUBMITTED]: 'neutral',
  [EMAIL_TYPES.COMPLAINT_RESOLVED]: 'success',
  [EMAIL_TYPES.COMPLAINT_DISMISSED]: 'neutral',
  [EMAIL_TYPES.MODERATION_WARNING]: 'warning',
  [EMAIL_TYPES.MODERATION_LISTING_SUSPENDED]: 'warning',
  [EMAIL_TYPES.MODERATION_TEMP_BAN]: 'error',
  [EMAIL_TYPES.MODERATION_PERM_BAN]: 'error',
  [EMAIL_TYPES.MODERATION_APPEAL_OUTCOME]: 'neutral',
  [EMAIL_TYPES.SANCTION_APPLIED]: 'error',
  [EMAIL_TYPES.SANCTION_UPDATED]: 'warning',
  [EMAIL_TYPES.SANCTION_LIFTED]: 'success',
  [EMAIL_TYPES.SANCTION_EXPIRED]: 'success'
};

export const EMAIL_TYPE_DOT_COLORS = {
  [EMAIL_TYPES.VERIFICATION]: 'bg-status-warning',
  [EMAIL_TYPES.VERIFICATION_CODE]: 'bg-status-warning',
  [EMAIL_TYPES.PASSWORD_RESET]: 'bg-status-error',
  [EMAIL_TYPES.WELCOME]: 'bg-status-success',
  [EMAIL_TYPES.PHONE_UPDATE]: 'bg-status-warning',
  [EMAIL_TYPES.NOTIFICATION]: 'bg-primary',
  [EMAIL_TYPES.OFFER_RECEIVED]: 'bg-primary',
  [EMAIL_TYPES.OFFER_COUNTER_RECEIVED]: 'bg-primary',
  [EMAIL_TYPES.OFFER_ACCEPTED]: 'bg-status-success',
  [EMAIL_TYPES.OFFER_REJECTED]: 'bg-status-error',
  [EMAIL_TYPES.OFFER_EXPIRED]: 'bg-text-muted',
  [EMAIL_TYPES.OFFER_COMPLETED]: 'bg-status-success',
  [EMAIL_TYPES.PROMOTIONAL]: 'bg-primary',
  [EMAIL_TYPES.PAYMENT_VERIFICATION]: 'bg-status-warning',
  [EMAIL_TYPES.PAYMENT_SUCCESS]: 'bg-status-success',
  [EMAIL_TYPES.PAYMENT_RECEIPT]: 'bg-status-success',
  [EMAIL_TYPES.AGREEMENT_UPDATED]: 'bg-text-muted',
  [EMAIL_TYPES.AGREEMENT_UPDATE]: 'bg-text-muted',
  [EMAIL_TYPES.SYSTEM]: 'bg-text-muted',
  [EMAIL_TYPES.PLATFORM_ANNOUNCEMENT]: 'bg-primary',
  [EMAIL_TYPES.ORDER_CONFIRMATION]: 'bg-status-success',
  [EMAIL_TYPES.ORDER_CANCELLED]: 'bg-status-error',
  [EMAIL_TYPES.ORDER_COMPLETED]: 'bg-status-success',
  [EMAIL_TYPES.ORDER_REFUNDED]: 'bg-status-warning',
  [EMAIL_TYPES.SALE_NOTIFICATION]: 'bg-status-success',
  [EMAIL_TYPES.MEMBERSHIP_ACTIVATED]: 'bg-primary',
  [EMAIL_TYPES.MEMBERSHIP_UPGRADE]: 'bg-primary',
  [EMAIL_TYPES.GREAT_SELLER]: 'bg-status-success',
  [EMAIL_TYPES.PRICE_CHANGE]: 'bg-primary',
  [EMAIL_TYPES.NEW_LISTING]: 'bg-primary',
  [EMAIL_TYPES.NEW_LISTING_NOTIFICATION]: 'bg-primary',
  [EMAIL_TYPES.AUDIT_ALERT]: 'bg-status-error',
  [EMAIL_TYPES.COMPLAINT_SUBMITTED]: 'bg-text-muted',
  [EMAIL_TYPES.COMPLAINT_RESOLVED]: 'bg-status-success',
  [EMAIL_TYPES.COMPLAINT_DISMISSED]: 'bg-text-muted',
  [EMAIL_TYPES.MODERATION_WARNING]: 'bg-status-warning',
  [EMAIL_TYPES.MODERATION_LISTING_SUSPENDED]: 'bg-status-warning',
  [EMAIL_TYPES.MODERATION_TEMP_BAN]: 'bg-status-error',
  [EMAIL_TYPES.MODERATION_PERM_BAN]: 'bg-status-error',
  [EMAIL_TYPES.MODERATION_APPEAL_OUTCOME]: 'bg-primary',
  [EMAIL_TYPES.SANCTION_APPLIED]: 'bg-status-error',
  [EMAIL_TYPES.SANCTION_UPDATED]: 'bg-status-warning',
  [EMAIL_TYPES.SANCTION_LIFTED]: 'bg-status-success',
  [EMAIL_TYPES.SANCTION_EXPIRED]: 'bg-status-success'
};

const EMOJI_STRIP_RE = /(?:[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]|\u{FE0F}|\u{200D})/gu;

export const stripEmailEmojis = (text) => {
  if (!text || typeof text !== 'string') return '';
  return text.replace(EMOJI_STRIP_RE, '');
};

export const decodeHtmlEntities = (str) => {
  if (!str || typeof str !== 'string') return '';
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&copy;|\u00A9/gi, '')
    .replace(/&quot;/gi, '"')
    .replace(/&(?:apos|#39|#x27);/gi, "'")
    .replace(/&lsquo;|&rsquo;/gi, "'")
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&hellip;/gi, '…')
    .replace(/&bull;/gi, '•')
    .replace(/&#(\d+);/g, (_, dec) => {
      try {
        return String.fromCodePoint(parseInt(dec, 10));
      } catch {
        return '';
      }
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      try {
        return String.fromCodePoint(parseInt(hex, 16));
      } catch {
        return '';
      }
    })
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&');
};

export const extractEmailPreview = (rawContent, subject = '') => {
  if (!rawContent || typeof rawContent !== 'string') return '';

  const htmlEndIdx = rawContent.toLowerCase().indexOf('</html>');
  const bounded = htmlEndIdx !== -1 ? rawContent.slice(0, htmlEndIdx + 7) : rawContent;

  const cleaned = bounded
    .replace(/<head[^>]*>[\s\S]*?<\/head>/gi, ' ')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<div[^>]*style=["'][^"']*display\s*:\s*none[^"']*["'][^>]*>[\s\S]*?<\/div>/gi, ' ')
    .replace(/<header[^>]*>[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[^>]*>[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<h[1-3][^>]*>[\s\S]*?<\/h[1-3]>/gi, ' ')
    .replace(/<div[^>]*class=["'][^"']*(?:brand-badge|brand-name|crown-icon|benefit-icon)[^"']*["'][^>]*>[\s\S]*?<\/div>/gi, ' ')
    .replace(/<div[^>]*class=["'][^"']*(?:header|footer)[^"']*["'][^>]*>[\s\S]*?<\/div>/gi, ' ')
    .replace(/<p[^>]*class=["'][^"']*greeting[^"']*["'][^>]*>[\s\S]*?<\/p>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');

  const decoded = decodeHtmlEntities(cleaned);
  let text = stripEmailEmojis(decoded).replace(/\s+/g, ' ').trim();

  if (subject) {
    const cleanSubj = stripEmailEmojis(String(subject)).trim();
    if (cleanSubj && text.toLowerCase().startsWith(cleanSubj.toLowerCase())) {
      text = text.slice(cleanSubj.length).trim();
    }
  }

  text = text
    .replace(/^(?:Merhaba|Sayın|Sevgili)\s+[^,]{1,40},?\s*/i, '')
    .replace(/\s*Saygılarımızla,?\s*SecondHand\s*Ekibi.*$/i, '')
    .replace(/\s*20\d{2}\s*SecondHand.*$/i, '')
    .trim();

  return formatMonetaryAmountsInText(text);
};

// The backend layout (templates/emails/layout.html) owns the email design. The inbox flattens the outer
// email chrome so the message flows directly inside the unified scrolling reading pane without nested boxes.
// Keep padding on body only (never on html): padding on html inflates documentElement.scrollHeight beyond
// body.scrollHeight, which traps wheel/trackpad scrolling inside the iframe.
// Color scheme is passed explicitly rather than relying on prefers-color-scheme inside the iframe (Safari ignores parent color-scheme).
const EMAIL_PALETTES = {
  light: {
    scheme: 'light',
    bg: '#FFFFFF',
    surface: '#F8FAFC',
    text: '#334155',
    heading: '#0F172A',
    muted: '#586578',
    border: '#E2E8F0',
    accent: '#0F766E',
    warning: '#D97706',
    buttonBg: '#0F172A',
    buttonHover: '#293548',
    buttonBorder: '#0F172A',
    buttonText: '#FFFFFF',
  },
  dark: {
    scheme: 'dark',
    bg: '#111827',
    surface: '#1E293B',
    text: '#CBD5E1',
    heading: '#F1F5F9',
    muted: '#94A3B8',
    border: '#334155',
    accent: '#2DD4BF',
    warning: '#F59E0B',
    buttonBg: '#0F766E',
    buttonHover: '#11847B',
    buttonBorder: '#14B8A6',
    buttonText: '#FFFFFF',
  },
};

const buildEditorialEmailStyle = (colorScheme = 'light') => {
  const p = EMAIL_PALETTES[colorScheme === 'dark' ? 'dark' : 'light'];
  return `
<style id="sh-editorial-email-style">
  :root {
    color-scheme: ${p.scheme};
  }
  html {
    height: auto !important;
    min-height: 0 !important;
    margin: 0 !important;
    padding: 0 !important;
    background-color: ${p.bg} !important;
  }
  body {
    display: flow-root !important;
    height: auto !important;
    min-height: 0 !important;
    margin: 0 !important;
    padding: 16px 24px 36px !important;
    background-color: ${p.bg} !important;
    font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 15px;
    line-height: 1.6;
    color: ${p.text} !important;
  }
  img, table {
    max-width: 100% !important;
  }
  .container, .content, section, article,
  div:not(.button):not(.code-value),
  table, tbody, thead, tfoot, tr, td, th, blockquote, pre {
    background-color: transparent !important;
    background-image: none !important;
  }
  p, li, div, span, td, blockquote, font {
    color: ${p.text} !important;
  }
  h1, h2, h3, h4, h5, h6, strong, b, th {
    color: ${p.heading} !important;
  }
  a:not(.button) {
    color: ${p.accent} !important;
    text-decoration: underline;
  }
  hr {
    border: 0 !important;
    border-top: 1px solid ${p.border} !important;
  }
  .container {
    max-width: 640px;
    margin: 0 !important;
    background-color: ${p.bg} !important;
    border: none !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    overflow: visible;
  }
  .header {
    display: none !important;
  }
  .content {
    padding: 0 !important;
  }
  .greeting, .section-title, .note-title, .listing-title, .signoff strong,
  table.details td.value, table.details tr.total td, .code-value {
    color: ${p.heading} !important;
  }
  .greeting *, .section-title *, .note-title *, .listing-title *,
  table.details td.value *, table.details tr.total td *, .code-value * {
    color: inherit !important;
  }
  .muted, .amount-label, .code-label, .code-hint, .signoff, .footer, table.details td.label {
    color: ${p.muted} !important;
  }
  .muted *, .amount-label *, .code-label *, .code-hint *, .footer *, table.details td.label * {
    color: inherit !important;
  }
  .note {
    color: ${p.text} !important;
    border-left-color: ${p.border} !important;
  }
  .note.note-warning, .note-warning {
    border-left-color: ${p.warning} !important;
  }
  .code-value {
    background-color: ${p.surface} !important;
    border-color: ${p.border} !important;
  }
  .amount-value, .listing-price {
    color: ${p.accent} !important;
  }
  .amount-value *, .listing-price * {
    color: inherit !important;
  }
  table.details td, .signoff {
    border-color: ${p.border} !important;
  }
  table.details tr.total td {
    border-top-color: ${p.border} !important;
  }
  .button {
    background-color: ${p.buttonBg} !important;
    color: ${p.buttonText} !important;
    border: 1px solid ${p.buttonBorder} !important;
  }
  .button * {
    color: inherit !important;
  }
  .button:hover {
    background-color: ${p.buttonHover} !important;
  }
  .footer {
    border-top: 1px solid ${p.border} !important;
    margin-top: 20px !important;
    padding: 14px 0 0 !important;
    background-color: transparent !important;
  }
  @media (max-width: 640px) {
    body {
      padding: 16px 20px 32px !important;
    }
  }
</style>
`;
};

export const getProcessedContent = (content, { colorScheme = 'light' } = {}) => {
  if (!content) return '';
  const resolvedScheme = colorScheme === 'dark' ? 'dark' : 'light';
  const schemeMeta = `<meta name="color-scheme" content="${resolvedScheme}">`;
  const editorialStyle = buildEditorialEmailStyle(resolvedScheme);
  const formatted = formatMonetaryAmountsInText(String(content));
  const htmlEndIdx = formatted.toLowerCase().indexOf('</html>');
  const bounded = htmlEndIdx !== -1 ? formatted.slice(0, htmlEndIdx + 7) : formatted;
  const cleaned = stripEmailEmojis(bounded).replace(/<meta[^>]+name=["']color-scheme["'][^>]*>/gi, '');

  const isHtml = /<[a-z][\s\S]*>/i.test(cleaned);
  if (isHtml) {
    if (/<\/head>/i.test(cleaned)) {
      const hasHeadOpen = /<head\b[^>]*>/i.test(cleaned);
      const withHeadMeta = hasHeadOpen
        ? cleaned.replace(/<head\b[^>]*>/i, (match) => `${match}${schemeMeta}`)
        : cleaned;
      const headEndInjection = hasHeadOpen
        ? `<base target="_top">${editorialStyle}</head>`
        : `${schemeMeta}<base target="_top">${editorialStyle}</head>`;
      return withHeadMeta.replace(/<\/head>/i, headEndInjection);
    }
    if (/<head\b[^>]*>/i.test(cleaned)) {
      return cleaned.replace(/<head\b[^>]*>/i, (match) => `${match}${schemeMeta}<base target="_top">${editorialStyle}`);
    }
    return `<!DOCTYPE html><html><head><meta charset="utf-8">${schemeMeta}<base target="_top">${editorialStyle}</head><body><div class="container"><div class="content">${cleaned}</div></div></body></html>`;
  }

  const escaped = cleaned
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return `<!DOCTYPE html><html><head><meta charset="utf-8">${schemeMeta}<base target="_top">${editorialStyle}</head><body><div class="container"><div class="content" style="white-space: pre-wrap; word-wrap: break-word;">${escaped}</div></div></body></html>`;
};

