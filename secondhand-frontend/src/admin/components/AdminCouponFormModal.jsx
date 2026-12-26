import { useTranslation } from 'react-i18next';
import { Button, Modal } from '../../common/components/ui/index.js';
import { inputNormal } from '../../common/components/forms/inputStyles.js';
import {
  Chip,
  ChoiceTile,
  FieldError,
  SectionCard,
  SectionStack,
} from '../../common/components/forms/FormPrimitives.jsx';
import {
  AUDIENCES,
  DISCOUNT_KINDS,
  hasLiveAudienceStats,
  INACTIVITY_DAY_PRESETS,
  isDormantAudience,
} from '../utils/couponFormUtils.js';
import { useEnums } from '../../common/hooks/useEnums.js';
import { enumLabel } from '../constants/adminLabels.js';

const inputCn = `${inputNormal} mt-1.5`;
const LABEL = 'text-sm font-semibold text-text-primary';

const AdminCouponFormModal = ({
  modal,
  form,
  setForm,
  errors,
  submitting,
  firstOrderAudience,
  audienceStats,
  audienceStatsLoading,
  discountableListingTypes,
  onClose,
  onSubmit,
  onAudienceSelect,
  onToggleListingType,
}) => {
  const { t } = useTranslation();
  const { getListingTypeLabel } = useEnums();
  const isEdit = modal?.mode === 'edit';

  return (
    <Modal
      isOpen={!!modal}
      onClose={onClose}
      title={modal === 'create' ? t('admin_new_coupon') : t('admin_edit_coupon')}
      description={modal === 'create' ? t('admin_coupon_create_desc') : t('admin_coupon_edit_desc')}
      size="xl"
      footer={
        <>
          <Button variant="soft" onClick={onClose}>
            {t('cancel', 'Vazgeç')}
          </Button>
          <Button type="submit" form="admin-coupon-form" disabled={submitting}>
            {submitting ? t('saving_progress', 'Kaydediliyor…') : t('save', 'Kaydet')}
          </Button>
        </>
      }
    >
      <form id="admin-coupon-form" onSubmit={onSubmit}>
        <SectionStack>
          <SectionCard title={t('temel_bilgiler')} description={t('admin_basic_info_subtitle')}>
            <div className="space-y-4">
              {modal === 'create' && (
                <label className="block">
                  <span className={LABEL}>
                    {t('kod')}
                    <span className="text-status-error">*</span>
                  </span>
                  <input
                    className={`${inputCn} uppercase tracking-wide`}
                    value={form.code}
                    onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
                    placeholder={t('ilk300')}
                    required
                  />
                  <FieldError error={errors?.code} />
                </label>
              )}
              <label className="block">
                <span className={LABEL}>
                  {t('ba_l_k')}
                  <span className="text-status-error">*</span>
                </span>
                <input
                  className={inputCn}
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder={t('liste_ve_deme_ad_mlar_nda_g_r_n_r')}
                  required
                />
                <FieldError error={errors?.title} />
              </label>
              <label className="block">
                <span className={LABEL}>{t('a_klama')}</span>
                <textarea
                  className={`${inputCn} min-h-20 resize-y leading-relaxed`}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder={t('kuponun_artlar_n_k_saca_yaz_n')}
                />
              </label>
            </div>
          </SectionCard>

          <SectionCard title={t('hedef_kitle')} description={t('admin_audience_subtitle')}>
            <div className="space-y-4">
              <fieldset>
                <legend className="sr-only">{t('hedef_kitle')}</legend>
                <div className="grid gap-2">
                  {AUDIENCES.map((opt) => (
                    <ChoiceTile
                      key={opt.value}
                      name="coupon-audience"
                      checked={form.audience === opt.value}
                      onSelect={() => onAudienceSelect(opt.value)}
                      title={t(opt.labelKey, opt.labelDefault)}
                      description={t(opt.hintKey, opt.hintDefault)}
                      disabled={isEdit}
                    />
                  ))}
                </div>
              </fieldset>
              {isEdit && (
                <p className="text-sm text-status-warning-text">{t('hedef_kitle_olu_turulduktan_sonra_de_i_t')}</p>
              )}

              {isDormantAudience(form.audience) && (
                <div>
                  <p className={LABEL}>{t('admin_coupon_inactivity_label', 'Siparişsiz Süre Eşiği (Gün)')}</p>
                  <p className="mt-0.5 text-sm text-text-tertiary">
                    {t(
                      'admin_coupon_inactivity_hint',
                      'Hazır sürelerden seçin veya özel gün sayısı girin. Uygun kullanıcı sayısı anlık hesaplanır.',
                    )}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {INACTIVITY_DAY_PRESETS.map((days) => (
                      <Chip
                        key={days}
                        selected={String(form.inactivityDays) === String(days)}
                        disabled={isEdit}
                        onClick={() => setForm((p) => ({ ...p, inactivityDays: String(days) }))}
                      >
                        {days} {t('days_short', 'gün')}
                      </Chip>
                    ))}
                    <div className="w-24">
                      <input
                        type="number"
                        min={1}
                        max={3650}
                        step={1}
                        disabled={isEdit}
                        value={form.inactivityDays}
                        onChange={(e) => setForm((p) => ({ ...p, inactivityDays: e.target.value }))}
                        className={`${inputNormal} tabular-nums`}
                        aria-label={t('admin_coupon_inactivity_custom', 'Özel gün sayısı')}
                      />
                    </div>
                  </div>
                  <FieldError error={errors?.inactivityDays} />
                </div>
              )}

              {hasLiveAudienceStats(form.audience) && (
                <div className="flex items-start justify-between gap-4 text-sm">
                  <div>
                    <p className="font-medium text-text-primary">
                      {t('anl_k_uygun_kullan_c', 'Anlık Uygun Kullanıcı')}
                    </p>
                    <p className="mt-0.5 text-text-tertiary">
                      {isDormantAudience(form.audience)
                        ? t(
                            'admin_audience_dormant_stats_desc',
                            'Son {{days}} günde tamamlanmış siparişi olmayan hedef kitle.',
                            {
                              days: form.inactivityDays || 30,
                            },
                          )
                        : form.audience === 'VERIFIED_USERS_ONLY'
                          ? t('admin_audience_verified_stats_desc', 'Hesabı doğrulanmış aktif kullanıcılar.')
                          : form.audience === 'ALL_USERS'
                            ? t('admin_audience_all_stats_desc', 'Platformdaki toplam kayıtlı kullanıcı sayısı.')
                            : t('tamamlanm_demeli_sipari_i_olmayan_kay_tl')}
                    </p>
                  </div>
                  <p className="shrink-0 text-2xl font-bold tabular-nums text-text-primary">
                    {audienceStatsLoading ? '…' : (audienceStats?.eligibleUserCount ?? '—')}{' '}
                    <span className="text-sm font-normal text-text-tertiary">{t('ki_i', 'kişi')}</span>
                  </p>
                </div>
              )}

              {form.audience === 'USER_ID_LIST' && (
                <label className="block">
                  <span className={LABEL}>{t('kullan_c_id_leri')}</span>
                  <span className="mt-0.5 block text-sm font-normal text-text-tertiary">
                    {t('virg_l_veya_bo_lukla_ay_r_n_yinelenenler')}
                  </span>
                  <input
                    className={`${inputCn} text-sm`}
                    value={form.eligibleUserIdsText}
                    onChange={(e) => setForm((p) => ({ ...p, eligibleUserIdsText: e.target.value }))}
                    placeholder={t('rn_12_48_102')}
                  />
                  <FieldError error={errors?.eligibleUserIdsText} />
                </label>
              )}
            </div>
          </SectionCard>

          <SectionCard title={t('yay_n_ve_s_re')} description={t('admin_publication_subtitle')}>
            <div className="space-y-4">
              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm((p) => ({ ...p, active: e.target.checked }))}
                  className="h-4 w-4 shrink-0 accent-accent-teal"
                />
                <span className={LABEL}>{t('kupon_yay_nda')}</span>
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className={LABEL}>{t('ba_lang')}</span>
                  <input
                    type="datetime-local"
                    className={inputCn}
                    value={form.startsAt}
                    onChange={(e) => setForm((p) => ({ ...p, startsAt: e.target.value }))}
                    disabled={firstOrderAudience}
                  />
                  <FieldError error={errors?.startsAt} />
                </label>
                <label className="block">
                  <span className={LABEL}>{t('biti')}</span>
                  <input
                    type="datetime-local"
                    className={inputCn}
                    value={form.endsAt}
                    onChange={(e) => setForm((p) => ({ ...p, endsAt: e.target.value }))}
                    disabled={firstOrderAudience}
                  />
                </label>
              </div>
              {firstOrderAudience && (
                <p className="text-sm text-text-muted">{t('bu_kuralda_s_re_s_n_r_yok_alanlar_kilitl')}</p>
              )}
            </div>
          </SectionCard>

          <SectionCard title={t('i_ndirim')} description={t('admin_discount_subtitle')}>
            <div className="space-y-4">
              <label className="block">
                <span className={LABEL}>{t('i_ndirim_t_r')}</span>
                <select
                  className={inputCn}
                  value={form.discountKind}
                  onChange={(e) => setForm((p) => ({ ...p, discountKind: e.target.value }))}
                  disabled={firstOrderAudience}
                >
                  {DISCOUNT_KINDS.map((k) => (
                    <option key={k} value={k}>
                      {enumLabel(t, 'discountKind', k)}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className={LABEL}>{t('de_er')}</span>
                  <input
                    type="number"
                    step="any"
                    className={inputCn}
                    value={form.value}
                    onChange={(e) => setForm((p) => ({ ...p, value: e.target.value }))}
                    disabled={firstOrderAudience}
                  />
                  <FieldError error={errors?.value} />
                </label>
                <label className="block">
                  <span className={LABEL}>{t('min_sepet')}</span>
                  <input
                    type="number"
                    step="any"
                    className={inputCn}
                    value={form.minSubtotal}
                    onChange={(e) => setForm((p) => ({ ...p, minSubtotal: e.target.value }))}
                    disabled={firstOrderAudience}
                  />
                  <FieldError error={errors?.minSubtotal} />
                </label>
              </div>
              <label className="block">
                <span className={LABEL}>{t('maks_indirim')}</span>
                <input
                  type="number"
                  step="any"
                  className={inputCn}
                  value={form.maxDiscount}
                  onChange={(e) => setForm((p) => ({ ...p, maxDiscount: e.target.value }))}
                  disabled={firstOrderAudience}
                />
              </label>
            </div>
          </SectionCard>

          <SectionCard title={t('r_n_kapsam')} description={t('admin_scope_subtitle')}>
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {discountableListingTypes.map((typeCode) => (
                  <Chip
                    key={typeCode}
                    selected={form.eligibleTypes.includes(typeCode)}
                    onClick={() => onToggleListingType(typeCode)}
                  >
                    {getListingTypeLabel(typeCode)}
                  </Chip>
                ))}
              </div>
            </div>
          </SectionCard>

          <SectionCard title={t('kullan_m_limitleri')} description={t('admin_limits_subtitle')}>
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className={LABEL}>{t('global_limit')}</span>
                  <span className="mt-0.5 block text-sm font-normal text-text-tertiary">{t('bo_s_n_rs_z')}</span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    className={inputCn}
                    value={form.usageLimitGlobal}
                    onChange={(e) => setForm((p) => ({ ...p, usageLimitGlobal: e.target.value }))}
                    disabled={firstOrderAudience}
                  />
                  <FieldError error={errors?.usageLimitGlobal} />
                </label>
                <label className="block">
                  <span className={LABEL}>{t('ki_i_ba_limit')}</span>
                  <span className="mt-0.5 block text-sm font-normal text-text-tertiary">{t('bo_s_n_rs_z')}</span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    className={inputCn}
                    value={form.usageLimitPerUser}
                    onChange={(e) => setForm((p) => ({ ...p, usageLimitPerUser: e.target.value }))}
                    disabled={firstOrderAudience}
                  />
                  <FieldError error={errors?.usageLimitPerUser} />
                </label>
              </div>
            </div>
          </SectionCard>
        </SectionStack>
      </form>
    </Modal>
  );
};

export default AdminCouponFormModal;
