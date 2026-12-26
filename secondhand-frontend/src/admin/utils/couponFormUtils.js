export const AUDIENCES = [
  {
    value: 'ALL_USERS',
    labelKey: 'admin_audience_all_users',
    labelDefault: 'Tüm Kullanıcılar',
    hintKey: 'admin_audience_all_users_hint',
    hintDefault: 'Tarih ve kullanım limitlerini sağlayan tüm giriş yapmış alıcılar.',
  },
  {
    value: 'NEVER_ORDERED_FIRST_ORDER',
    labelKey: 'admin_audience_first_order',
    labelDefault: 'Hiç Sipariş Vermemişler (İlk Sipariş)',
    hintKey: 'admin_audience_first_order_hint',
    hintDefault: 'Ödemesi tamamlanmış hiç siparişi olmayan yeni kullanıcılar (300 TL sabit).',
  },
  {
    value: 'NO_ORDER_IN_LAST_DAYS',
    labelKey: 'admin_audience_no_order_days',
    labelDefault: 'Son X Gündür Sipariş Vermeyenler',
    hintKey: 'admin_audience_no_order_days_hint',
    hintDefault:
      'Belirlenen gün sayısı boyunca tamamlanmış siparişi olmayan kullanıcılar (hiç sipariş vermeyenler dahil).',
  },
  {
    value: 'RETURNING_DORMANT_BUYERS',
    labelKey: 'admin_audience_returning_dormant',
    labelDefault: 'Eski Alıcılar (Geri Kazanım / Win-Back)',
    hintKey: 'admin_audience_returning_dormant_hint',
    hintDefault: 'Daha önce en az 1 tamamlanmış siparişi olup son X gündür sipariş vermemiş alıcılar.',
  },
  {
    value: 'VERIFIED_USERS_ONLY',
    labelKey: 'admin_audience_verified_only',
    labelDefault: 'Yalnızca Doğrulanmış Hesaplar',
    hintKey: 'admin_audience_verified_only_hint',
    hintDefault: 'E-posta/hesap doğrulamasını tamamlamış güvenilir kullanıcılar.',
  },
  {
    value: 'USER_ID_LIST',
    labelKey: 'admin_audience_id_list',
    labelDefault: 'Belirli Kullanıcı ID Listesi',
    hintKey: 'admin_audience_id_list_hint',
    hintDefault: 'Yalnızca aşağıda belirtilen kullanıcı ID listesine tanımlı özel kupon.',
  },
];

export const INACTIVITY_DAY_PRESETS = [14, 30, 60, 90, 180];

export const isDormantAudience = (audience) =>
  audience === 'NO_ORDER_IN_LAST_DAYS' || audience === 'RETURNING_DORMANT_BUYERS';

export const hasLiveAudienceStats = (audience) => audience && audience !== 'USER_ID_LIST';

export const FIRST_ORDER_PRESET = {
  titleKey: 'admin_first_order_preset_title',
  descriptionKey: 'admin_first_order_preset_desc',
  discountKind: 'ORDER_FIXED',
  value: '300',
  usageLimitPerUser: '1',
  usageLimitGlobal: '',
  startsAt: '',
  endsAt: '',
  minSubtotal: '',
  maxDiscount: '',
};

export const DISCOUNT_KINDS = [
  'ORDER_PERCENT',
  'ORDER_FIXED',
  'TYPE_PERCENT',
  'TYPE_FIXED',
  'THRESHOLD_FIXED',
  'THRESHOLD_PERCENT',
];

export const emptyCouponForm = () => ({
  code: '',
  title: '',
  description: '',
  audience: 'ALL_USERS',
  inactivityDays: '30',
  forAllUsers: true,
  eligibleUserIdsText: '',
  active: true,
  startsAt: '',
  endsAt: '',
  discountKind: 'ORDER_PERCENT',
  value: '',
  minSubtotal: '',
  maxDiscount: '',
  eligibleTypes: [],
  usageLimitGlobal: '',
  usageLimitPerUser: '',
});

export const couponRowToForm = (row) => {
  const inferredAudience = row.audience || (row.forAllUsers !== false ? 'ALL_USERS' : 'USER_ID_LIST');
  return {
    code: row.code || '',
    title: row.title || '',
    description: row.description || '',
    audience: inferredAudience,
    inactivityDays: row.inactivityDays != null ? String(row.inactivityDays) : '30',
    forAllUsers: row.forAllUsers !== false,
    eligibleUserIdsText: Array.isArray(row.eligibleUserIds) ? [...row.eligibleUserIds].join(', ') : '',
    active: !!row.active,
    startsAt: toInputDateTime(row.startsAt),
    endsAt: toInputDateTime(row.endsAt),
    discountKind: row.discountKind || 'ORDER_PERCENT',
    value: row.value != null ? String(row.value) : '',
    minSubtotal: row.minSubtotal != null ? String(row.minSubtotal) : '',
    maxDiscount: row.maxDiscount != null ? String(row.maxDiscount) : '',
    eligibleTypes: Array.isArray(row.eligibleTypes) ? [...row.eligibleTypes] : [],
    usageLimitGlobal: row.usageLimitGlobal != null ? String(row.usageLimitGlobal) : '',
    usageLimitPerUser: row.usageLimitPerUser != null ? String(row.usageLimitPerUser) : '',
  };
};

export const parseIds = (text) => {
  if (!text?.trim()) return [];
  return [
    ...new Set(
      text
        .split(/[\s,]+/)
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n > 0),
    ),
  ];
};

export const toInputDateTime = (v) => {
  if (!v) return '';
  const s = typeof v === 'string' ? v : String(v);
  if (s.length >= 16) return s.slice(0, 16);
  return s;
};

export const numOrUndef = (raw) => {
  if (raw === '' || raw == null) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
};

export const audienceSummary = (row, t) => {
  const a = row.audience || (row.forAllUsers !== false ? 'ALL_USERS' : 'USER_ID_LIST');
  if (a === 'NEVER_ORDERED_FIRST_ORDER') {
    return { label: t('admin_audience_first_order_short', 'İlk Sipariş'), hint: '' };
  }
  if (a === 'NO_ORDER_IN_LAST_DAYS') {
    return {
      label: t('admin_audience_no_order_days_short', 'Son {{days}} gün siparişsiz', { days: row.inactivityDays ?? 30 }),
      hint: '',
    };
  }
  if (a === 'RETURNING_DORMANT_BUYERS') {
    return {
      label: t('admin_audience_returning_dormant_short', 'Geri Kazanım ({{days}} gün)', {
        days: row.inactivityDays ?? 30,
      }),
      hint: '',
    };
  }
  if (a === 'VERIFIED_USERS_ONLY') {
    return { label: t('admin_audience_verified_only_short', 'Doğrulanmış Hesaplar'), hint: '' };
  }
  if (a === 'USER_ID_LIST') {
    const n = row.eligibleUserIds?.length ?? 0;
    return {
      label: t('admin_audience_id_list', 'Kullanıcı ID Listesi'),
      hint: `${n} ${t('admin_users_count', 'kullanıcı')}`,
    };
  }
  return { label: t('admin_audience_all_users', 'Tüm Kullanıcılar'), hint: '' };
};

/** A coupon form rule broken by one field; the modal shows the message under that field. */
export class CouponFieldError extends Error {
  constructor(field, message) {
    super(message);
    this.field = field;
  }
}

const fail = (field, message) => {
  throw new CouponFieldError(field, message);
};

const validateAudienceFields = (form, audience, eligibleUserIds, t) => {
  if (audience === 'USER_ID_LIST' && eligibleUserIds.length === 0) {
    fail('eligibleUserIdsText', t('admin_err_id_list_empty', 'En az bir kullanıcı ID girin.'));
  }
  if (isDormantAudience(audience)) {
    const days = numOrUndef(form.inactivityDays);
    if (!Number.isInteger(days) || days < 1 || days > 3650) {
      fail('inactivityDays', t('admin_err_inactivity_days', 'Gün sayısı 1 ile 3650 arasında tam sayı olmalıdır.'));
    }
  }
  if (audience === 'NEVER_ORDERED_FIRST_ORDER') {
    const v = Number(form.value);
    if (form.discountKind !== 'ORDER_FIXED' || !Number.isFinite(v) || v !== 300) {
      fail('value', t('admin_err_first_order_discount'));
    }
    if (numOrUndef(form.usageLimitPerUser) !== 1) {
      fail('usageLimitPerUser', t('admin_err_per_user_limit_one'));
    }
    if (form.startsAt || form.endsAt) {
      fail('startsAt', t('admin_err_first_order_no_dates'));
    }
    if (numOrUndef(form.usageLimitGlobal) != null) {
      fail('usageLimitGlobal', t('admin_err_first_order_no_global_limit'));
    }
    if (numOrUndef(form.minSubtotal) != null || numOrUndef(form.maxDiscount) != null) {
      fail('minSubtotal', t('admin_err_first_order_no_min_max'));
    }
  }
};

export const buildCreateCouponBody = (form, t) => {
  const code = form.code.trim().toUpperCase();
  if (!code) fail('code', t('admin_err_code_required'));
  if (!form.title?.trim()) fail('title', t('admin_err_title_required'));
  const audience = form.audience || 'ALL_USERS';
  const eligibleUserIds = parseIds(form.eligibleUserIdsText);
  validateAudienceFields(form, audience, eligibleUserIds, t);
  const firstOrderAudience = audience === 'NEVER_ORDERED_FIRST_ORDER';

  return {
    code,
    audience,
    inactivityDays: isDormantAudience(audience) ? numOrUndef(form.inactivityDays) : undefined,
    title: form.title.trim(),
    description: form.description?.trim() || undefined,
    forAllUsers: audience === 'ALL_USERS',
    eligibleUserIds: audience === 'USER_ID_LIST' ? eligibleUserIds : undefined,
    active: form.active,
    startsAt: firstOrderAudience ? null : form.startsAt || null,
    endsAt: firstOrderAudience ? null : form.endsAt || null,
    discountKind: form.discountKind,
    value: numOrUndef(form.value),
    minSubtotal: firstOrderAudience ? undefined : numOrUndef(form.minSubtotal),
    maxDiscount: firstOrderAudience ? undefined : numOrUndef(form.maxDiscount),
    eligibleTypes: form.eligibleTypes?.length ? [...form.eligibleTypes] : undefined,
    usageLimitGlobal: firstOrderAudience ? undefined : numOrUndef(form.usageLimitGlobal),
    usageLimitPerUser: numOrUndef(form.usageLimitPerUser),
  };
};

export const buildUpdateCouponBody = (form, t) => {
  const audience = form.audience || 'ALL_USERS';
  const eligibleUserIds = parseIds(form.eligibleUserIdsText);
  validateAudienceFields(form, audience, eligibleUserIds, t);
  const firstOrderAudience = audience === 'NEVER_ORDERED_FIRST_ORDER';

  return {
    audience,
    inactivityDays: isDormantAudience(audience) ? numOrUndef(form.inactivityDays) : null,
    title: form.title?.trim() || undefined,
    description: form.description?.trim() || undefined,
    forAllUsers: audience === 'ALL_USERS',
    eligibleUserIds: audience === 'USER_ID_LIST' ? eligibleUserIds : [],
    active: form.active,
    startsAt: firstOrderAudience ? null : form.startsAt || null,
    endsAt: firstOrderAudience ? null : form.endsAt || null,
    discountKind: form.discountKind,
    value: numOrUndef(form.value),
    minSubtotal: firstOrderAudience ? null : numOrUndef(form.minSubtotal),
    maxDiscount: firstOrderAudience ? null : numOrUndef(form.maxDiscount),
    eligibleTypes: form.eligibleTypes?.length ? [...form.eligibleTypes] : [],
    usageLimitGlobal: firstOrderAudience ? null : numOrUndef(form.usageLimitGlobal),
    usageLimitPerUser: numOrUndef(form.usageLimitPerUser),
  };
};
