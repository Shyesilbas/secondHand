// Turkish labels and status tones for backend enums. Components translate through enumLabel(t, ...),
// so raw enum values never reach the screen. Tones map to AdminStatusDot colors.

export const LABELS = Object.freeze({
  taskStatus: {
    OPEN: ['Açık', 'warning'],
    IN_PROGRESS: ['Üstlenildi', 'info'],
    CLOSED: ['Kapatıldı', 'success'],
    EXPIRED_TO_AI: ['Aura AI devraldı', 'muted'],
  },
  taskType: {
    APPEAL_REVIEW: ['İtiraz incelemesi'],
    COMPLAINT_REVIEW: ['Şikayet incelemesi'],
    SUPPORT_REQUEST: ['Yardım talebi'],
    SANCTION_APPROVAL: ['Hesap kapatma onayı'],
    LISTING_MODERATION: ['İlan moderasyonu'],
    OUTBOX_RECOVERY: ['Outbox kurtarma'],
    GENERAL: ['Genel operasyon'],
  },
  priority: {
    LOW: ['Düşük', 'muted'],
    NORMAL: ['Normal', 'muted'],
    HIGH: ['Yüksek', 'warning'],
    URGENT: ['Acil', 'error'],
  },
  availability: {
    AVAILABLE: ['Müsait', 'success'],
    ON_TASK: ['Görevde', 'warning'],
    AWAY: ['Uzakta', 'muted'],
  },
  adminStatus: {
    ACTIVE: ['Aktif', 'success'],
    SUSPENDED: ['Askıda', 'error'],
  },
  complaintStatus: {
    PENDING: ['Bekliyor', 'warning'],
    INVESTIGATING: ['İnceleniyor', 'info'],
    RESOLVED: ['Çözüldü', 'success'],
    DISMISSED: ['Reddedildi', 'muted'],
  },
  appealStatus: {
    NONE: ['İtiraz yok', 'muted'],
    PENDING: ['İnceleme bekliyor', 'warning'],
    APPROVED: ['Onaylandı', 'success'],
    REJECTED: ['Reddedildi', 'error'],
  },
  penalty: {
    NONE: ['Ceza yok', 'muted'],
    WARNING: ['Uyarı', 'warning'],
    LISTING_SUSPENDED: ['İlan askıya alındı', 'warning'],
    TEMP_BAN_7_DAYS: ['7 gün geçici kısıtlama', 'error'],
    PERM_BAN: ['Kalıcı yasak', 'error'],
  },
  violation: {
    HARASSMENT: ['Taciz'],
    OFF_PLATFORM_TRADING: ['Platform dışı ticaret'],
    SCAM_FRAUD: ['Dolandırıcılık'],
    INAPPROPRIATE_CONTENT: ['Uygunsuz içerik'],
    FALSE_ADVERTISING: ['Yanıltıcı ilan'],
    NONE: ['İhlal yok'],
    MALICIOUS_REPORT: ['Kötü niyetli bildirim'],
  },
  accountStatus: {
    ACTIVE: ['Aktif', 'success'],
    PENDING: ['Doğrulama bekliyor', 'warning'],
    CLOSED: ['Kapalı', 'muted'],
    BLOCKED: ['Engelli', 'error'],
  },
  listingStatus: {
    ACTIVE: ['Yayında', 'success'],
    INACTIVE: ['Pasif', 'muted'],
    DRAFT: ['Taslak', 'muted'],
    SOLD: ['Satıldı', 'info'],
    DELETED: ['Silindi', 'error'],
  },
  listingType: {
    VEHICLE: ['Vasıta'],
    ELECTRONICS: ['Elektronik'],
    REAL_ESTATE: ['Emlak'],
    CLOTHING: ['Giyim'],
    BOOKS: ['Kitap'],
    SPORTS: ['Spor'],
    OTHER: ['Diğer'],
  },
  orderStatus: {
    PENDING: ['Bekliyor', 'warning'],
    CONFIRMED: ['Onaylandı', 'info'],
    PROCESSING: ['Hazırlanıyor', 'info'],
    SHIPPED: ['Kargoda', 'info'],
    DELIVERED: ['Teslim edildi', 'success'],
    COMPLETED: ['Tamamlandı', 'success'],
    CANCELLED: ['İptal edildi', 'muted'],
    REFUNDED: ['İade edildi', 'muted'],
    MEETUP_PENDING: ['Buluşma bekliyor', 'warning'],
    HANDOVER_CONFIRMED: ['Teslim onaylandı', 'success'],
    VERIFICATION_LOCKED: ['Doğrulama kilitli', 'error'],
  },
  paymentStatus: {
    PENDING: ['Bekliyor', 'warning'],
    PAID: ['Ödendi', 'success'],
    ESCROW: ['Güvencede', 'info'],
    COMPLETED: ['Tamamlandı', 'success'],
    FAILED: ['Başarısız', 'error'],
    REFUNDED: ['İade edildi', 'muted'],
    PARTIALLY_REFUNDED: ['Kısmi iade', 'warning'],
    DISPUTED: ['İtirazlı', 'error'],
    CANCELLED: ['İptal edildi', 'muted'],
  },
  shippingStatus: {
    PENDING: ['Hazırlanıyor', 'warning'],
    IN_TRANSIT: ['Yolda', 'info'],
    DELIVERED: ['Teslim edildi', 'success'],
    CANCELLED: ['İptal edildi', 'muted'],
  },
  transactionType: {
    LISTING_CREATION: ['İlan ücreti'],
    ITEM_PURCHASE: ['Ürün alımı'],
    ITEM_SALE: ['Ürün satışı'],
    REFUND: ['İade'],
    EWALLET_DEPOSIT: ['Cüzdana yükleme'],
    EWALLET_WITHDRAWAL: ['Cüzdandan çekim'],
    EWALLET_PAYMENT_RECEIVED: ['Cüzdana gelen ödeme'],
    SHOWCASE_PAYMENT: ['Vitrin ödemesi'],
    MEMBERSHIP_PAYMENT: ['Üyelik ödemesi'],
    SHIPPING_FEE: ['Kargo ücreti'],
  },
  supportStatus: {
    OPEN: ['Açık', 'warning'],
    IN_PROGRESS: ['İnceleniyor', 'info'],
    RESOLVED: ['Yanıtlandı', 'success'],
  },
  supportCategory: {
    PAYMENT_ISSUE: ['Ödeme sorunu'],
    DELIVERY_ISSUE: ['Teslimat sorunu'],
    ITEM_PROBLEM: ['Ürün sorunu'],
    REFUND_ISSUE: ['İade sorunu'],
    SANCTION_APPEAL: ['Kısıtlama itirazı'],
    OTHER: ['Diğer'],
  },
  supportSubject: {
    ORDER: ['Sipariş'],
    PAYMENT: ['Ödeme kaydı'],
    SANCTION: ['Kısıtlama'],
  },
  sanctionStatus: {
    PENDING_APPROVAL: ['Onay bekliyor', 'warning'],
    ACTIVE: ['Yürürlükte', 'error'],
    EXPIRED: ['Süresi doldu', 'muted'],
    LIFTED: ['Kaldırıldı', 'success'],
    REJECTED: ['Onaylanmadı', 'muted'],
  },
  sanctionSource: {
    ADMIN: ['Yönetici'],
    COMPLAINT: ['Şikayet kararı'],
    LEGACY: ['Eski kayıt'],
  },
  sanctionReason: {
    HARASSMENT: ['Taciz veya hakaret'],
    FRAUD_RISK: ['Dolandırıcılık şüphesi'],
    OFF_PLATFORM_TRADING: ['Platform dışı işlem'],
    PROHIBITED_LISTING: ['Kurallara aykırı ilan'],
    PAYMENT_ABUSE: ['Ödeme kötüye kullanımı'],
    SPAM: ['Spam veya toplu mesaj'],
    COMPLAINT_DECISION: ['Şikayet kararı'],
    POLICY_VIOLATION: ['Kullanım koşulları ihlali'],
    OTHER: ['Diğer'],
  },
  restrictedAction: {
    SEND_MESSAGE: ['Mesaj gönderme'],
    CREATE_LISTING: ['İlan verme'],
    MAKE_OFFER: ['Teklif verme'],
    CHECKOUT: ['Satın alma'],
  },
  auditEventType: {
    ADMIN_ACTION: ['Yönetici işlemi'],
    LOGIN_SUCCESS: ['Başarılı giriş'],
    LOGIN_FAILURE: ['Başarısız giriş'],
    LOGOUT: ['Çıkış'],
    PASSWORD_CHANGE_SUCCESS: ['Şifre değişti'],
    PASSWORD_CHANGE_FAILURE: ['Şifre değişikliği başarısız'],
  },
  auditEventStatus: {
    SUCCESS: ['Başarılı', 'success'],
    FAILURE: ['Başarısız', 'error'],
  },
  outboxType: {
    PAYMENT: ['Ödeme'],
    ORDER: ['Sipariş'],
    ESCROW: ['Escrow'],
  },
  outboxStatus: {
    FAILED: ['Başarısız', 'error'],
    PENDING: ['Bekliyor', 'warning'],
    PROCESSED: ['İşlendi', 'success'],
  },
  department: {
    OPERATIONS: ['Operasyon'],
    TRUST_SAFETY: ['Güven ve Güvenlik'],
    FINANCE: ['Finans'],
    SUPPORT: ['Destek'],
    ENGINEERING: ['Mühendislik'],
  },
  discountKind: {
    ORDER_PERCENT: ['Sepette yüzde indirim'],
    ORDER_FIXED: ['Sepette tutar indirimi'],
    TYPE_PERCENT: ['Kategoride yüzde indirim'],
    TYPE_FIXED: ['Kategoride tutar indirimi'],
    THRESHOLD_PERCENT: ['Alt limitli yüzde indirim'],
    THRESHOLD_FIXED: ['Alt limitli tutar indirimi'],
  },
  couponActive: {
    true: ['Aktif', 'success'],
    false: ['Pasif', 'muted'],
  },
  referenceType: {
    COMPLAINT: ['Şikayet'],
    COMPLAINT_APPEAL: ['İtiraz'],
    SUPPORT_REQUEST: ['Yardım talebi'],
    SANCTION_APPROVAL: ['Kısıtlama onayı'],
  },
});

export const enumLabel = (t, group, value) => {
  if (value === null || value === undefined || value === '') return '-';
  const entry = LABELS[group]?.[value];
  return t(`admin_enum_${group}_${value}`, entry ? entry[0] : String(value));
};

export const enumTone = (group, value) => LABELS[group]?.[value]?.[1] || 'muted';

/** Status filter value meaning "every unfinished status" (pending and in review), as the dashboard counts them. */
export const OPEN_STATUS_FILTER = 'open';

/** Status options with an extra "open" choice after "all", for lists whose dashboard tile counts several statuses. */
export const openStatusOptions = (t, group, allLabel) => {
  const [all, ...rest] = enumOptions(t, group, allLabel);
  return [all, { value: OPEN_STATUS_FILTER, label: t('admin_status_open_all', 'Açık olanlar') }, ...rest];
};

/** [{ value, label }] for a select; `allLabel` adds a leading "all" option. */
export const enumOptions = (t, group, allLabel) => {
  const options = Object.keys(LABELS[group] || {}).map((value) => ({ value, label: enumLabel(t, group, value) }));
  return allLabel ? [{ value: '', label: allLabel }, ...options] : options;
};
