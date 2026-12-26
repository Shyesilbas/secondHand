import { useTranslation } from 'react-i18next';
import { useEnums } from '../../common/hooks/useEnums.js';
import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Modal } from '../../common/components/ui/index.js';
import { campaignService } from '../../listing/services/campaignService.js';
import { listingService } from '../../listing/services/listingService.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { formatCurrency } from '../../common/formatters.js';
import { refreshCampaignAffectedQueries } from '../campaignQueries.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { MINUTE_MS } from '../../common/constants/time.js';
import { inputNormal } from '../../common/components/forms/inputStyles.js';
import { Chip, ChoiceTile } from '../../common/components/forms/FormPrimitives.jsx';

const LABEL = 'mb-1.5 block text-sm font-semibold text-text-primary';

const defaultForm = {
  name: '',
  active: true,
  discountKind: 'PERCENT',
  value: '',
  startsAt: '',
  endsAt: '',
  mode: 'LISTING',
  // ALL, LISTING, TYPE
  campaignType: 'STANDARD',
  // STANDARD, BUNDLE
  eligibleListingIds: [],
  eligibleTypes: [],
  minQuantity: 1,
  applyToFutureListings: false,
};
const toLocalDateTime = (value) => {
  if (!value) return null;
  return value.length === 16 ? `${value}:00` : value;
};
const normalizeCampaign = (campaign) => {
  if (!campaign) return null;
  const eligibleListingIds = Array.isArray(campaign.eligibleListingIds) ? campaign.eligibleListingIds : [];
  const eligibleTypes = Array.isArray(campaign.eligibleTypes) ? campaign.eligibleTypes : [];
  const isBundle = campaign.minQuantity > 1 && !eligibleListingIds.length && !eligibleTypes.length;
  let mode = 'ALL';
  if (eligibleListingIds.length > 0) mode = 'LISTING';
  else if (eligibleTypes.length > 0) mode = 'TYPE';
  return {
    id: campaign.id,
    name: campaign.name || '',
    active: Boolean(campaign.active),
    discountKind: campaign.discountKind || 'PERCENT',
    value: campaign.value != null ? String(campaign.value) : '',
    startsAt: campaign.startsAt ? campaign.startsAt.slice(0, 16) : '',
    endsAt: campaign.endsAt ? campaign.endsAt.slice(0, 16) : '',
    mode,
    campaignType: isBundle ? 'BUNDLE' : 'STANDARD',
    eligibleListingIds,
    eligibleTypes,
    minQuantity: campaign.minQuantity != null ? Number(campaign.minQuantity) : 1,
    applyToFutureListings: Boolean(campaign.applyToFutureListings),
  };
};
const CreateCampaignModal = ({ isOpen, onClose, onSuccess, initialListingId, editingCampaign }) => {
  const { t } = useTranslation();
  const { showError, showSuccess } = useNotification();
  const queryClient = useQueryClient();
  const { discountableListingTypes, getListingTypeLabel } = useEnums();
  const [form, setForm] = useState(defaultForm);
  const [isSaving, setIsSaving] = useState(false);
  const { data: myListings = [] } = useQuery({
    queryKey: QUERY_KEYS.listings.campaignCandidates,
    queryFn: async () => {
      const res = await listingService.getMyListings(0, 50);
      return Array.isArray(res) ? res : Array.isArray(res?.content) ? res.content : [];
    },
    enabled: isOpen,
    staleTime: 2 * MINUTE_MS,
  });
  const availableListings = useMemo(() => {
    return (myListings || []).filter((l) => discountableListingTypes.includes(l?.type));
  }, [myListings, discountableListingTypes]);
  const availableTypes = useMemo(() => {
    const types = new Set();
    availableListings.forEach((l) => {
      if (l?.type) types.add(l.type);
    });
    return Array.from(types).sort();
  }, [availableListings]);
  // My listings are now fetched and cached using useQuery above
  useEffect(() => {
    if (!isOpen) return;
    if (editingCampaign) {
      setForm(normalizeCampaign(editingCampaign) || defaultForm);
      return;
    }
    if (initialListingId) {
      setForm({
        ...defaultForm,
        mode: 'LISTING',
        eligibleListingIds: [initialListingId],
      });
      return;
    }
    setForm(defaultForm);
  }, [isOpen, initialListingId, editingCampaign]);
  if (!isOpen) return null;
  const save = async () => {
    setIsSaving(true);
    try {
      const payload = {
        name: form.name?.trim(),
        active: Boolean(form.active),
        startsAt: toLocalDateTime(form.startsAt),
        endsAt: toLocalDateTime(form.endsAt),
        discountKind: form.discountKind,
        value: form.value !== '' ? Number(form.value) : null,
        eligibleListingIds:
          form.campaignType === 'STANDARD' && form.mode === 'LISTING' ? form.eligibleListingIds : null,
        eligibleTypes: form.campaignType === 'STANDARD' && form.mode === 'TYPE' ? form.eligibleTypes : null,
        minQuantity: form.campaignType === 'BUNDLE' ? form.minQuantity || 2 : 1,
        applyToFutureListings: form.campaignType === 'BUNDLE' || Boolean(form.applyToFutureListings),
      };
      if (editingCampaign?.id) {
        await campaignService.update(editingCampaign.id, payload);
        showSuccess(
          t('campaign_updated_title', 'Kampanya güncellendi'),
          t('campaign_updated_body', 'Kampanyanız güncellendi.'),
        );
      } else {
        await campaignService.create(payload);
        showSuccess(
          t('campaign_created_title', 'Kampanya oluşturuldu'),
          t('campaign_created_body', 'Kampanyanız oluşturuldu.'),
        );
      }
      // Listing prices change with the campaign wherever the modal was opened from.
      refreshCampaignAffectedQueries(queryClient);
      onSuccess?.();
      onClose?.();
    } catch (e) {
      showError(null, getErrorMessage(e, t('campaign_save_failed', 'Kampanya kaydedilemedi.')));
    } finally {
      setIsSaving(false);
    }
  };
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const toggleIn = (key, value) =>
    setForm((prev) => ({
      ...prev,
      [key]: prev[key].includes(value) ? prev[key].filter((item) => item !== value) : [...prev[key], value],
    }));
  const isBundle = form.campaignType === 'BUNDLE';
  const scopes = [
    ['ALL', t('campaign_scope_all', 'Tüm ilanların')],
    ['LISTING', t('campaign_scope_listing', 'Seçili ilanlar')],
    ['TYPE', t('campaign_scope_type', 'İlan tipleri')],
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        editingCampaign ? t('campaign_edit_title', 'Kampanyayı düzenle') : t('campaign_create_title', 'Yeni kampanya')
      }
      size="lg"
      footer={
        <>
          <Button variant="soft" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button onClick={save} disabled={isSaving}>
            {isSaving
              ? t('saving_progress', 'Kaydediliyor…')
              : editingCampaign
                ? t('save_changes', 'Değişiklikleri Kaydet')
                : t('campaign_launch', 'Kampanyayı başlat')}
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        <fieldset>
          <legend className={LABEL}>{t('choose_type')}</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ChoiceTile
              name="campaign-type"
              checked={!isBundle}
              onSelect={() => set({ campaignType: 'STANDARD', minQuantity: 1 })}
              title={t('standard_discount')}
              description={t('apply_to_specific_items_or_categories')}
            />
            <ChoiceTile
              name="campaign-type"
              checked={isBundle}
              onSelect={() => set({ campaignType: 'BUNDLE', mode: 'ALL', minQuantity: 2 })}
              title={t('bundle_save')}
              description={t('multi_item_rewards_for_all_your_listings')}
            />
          </div>
        </fieldset>

        <div>
          <label htmlFor="campaign-name" className={LABEL}>
            {t('campaign_name')}
          </label>
          <input
            id="campaign-name"
            value={form.name}
            onChange={(e) => set({ name: e.target.value })}
            className={inputNormal}
            placeholder={t('e_g_summer_special_2024')}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="campaign-kind" className={LABEL}>
              {t('discount_type')}
            </label>
            <select
              id="campaign-kind"
              value={form.discountKind}
              onChange={(e) => set({ discountKind: e.target.value })}
              className={inputNormal}
            >
              <option value="PERCENT">{t('percentage')}</option>
              <option value="FIXED">{t('fixed_amount')}</option>
            </select>
          </div>
          <div>
            <label htmlFor="campaign-value" className={LABEL}>
              {t('value')}
            </label>
            <input
              id="campaign-value"
              type="number"
              value={form.value}
              onChange={(e) => set({ value: e.target.value })}
              className={`${inputNormal} tabular-nums`}
              placeholder="0"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="campaign-start" className={LABEL}>
              {t('starts_at')}
            </label>
            <input
              id="campaign-start"
              type="datetime-local"
              value={form.startsAt}
              onChange={(e) => set({ startsAt: e.target.value })}
              className={inputNormal}
            />
          </div>
          <div>
            <label htmlFor="campaign-end" className={LABEL}>
              {t('ends_at')}
            </label>
            <input
              id="campaign-end"
              type="datetime-local"
              value={form.endsAt}
              onChange={(e) => set({ endsAt: e.target.value })}
              className={inputNormal}
            />
          </div>
        </div>

        {isBundle ? (
          <div>
            <label htmlFor="campaign-min" className={LABEL}>
              {t('minimum_item_quantity')}
            </label>
            <input
              id="campaign-min"
              type="number"
              min="2"
              value={form.minQuantity}
              onChange={(e) => set({ minQuantity: e.target.value })}
              className={`${inputNormal} tabular-nums`}
            />
            <p className="mt-1.5 text-sm text-text-secondary">
              {t(
                'campaign_bundle_hint',
                'Tüm aktif ilanlarında geçerli olur; sepetine {{count}} veya daha fazla ürün ekleyen alıcı indirimi alır.',
                { count: Number(form.minQuantity) || 2 },
              )}
            </p>
          </div>
        ) : (
          <fieldset>
            <legend className={LABEL}>{t('select_eligibility')}</legend>
            <div className="flex flex-wrap gap-2">
              {scopes.map(([mode, text]) => (
                <Chip
                  key={mode}
                  selected={form.mode === mode}
                  onClick={() => set({ mode, eligibleListingIds: [], eligibleTypes: [] })}
                >
                  {text}
                </Chip>
              ))}
            </div>

            {form.mode === 'LISTING' && (
              <ul className="mt-3 divide-y divide-border-light">
                {availableListings.map((l) => (
                  <li key={l.id}>
                    <label className="flex cursor-pointer items-center gap-3 py-3 text-sm">
                      <input
                        type="checkbox"
                        checked={form.eligibleListingIds.includes(l.id)}
                        onChange={() => toggleIn('eligibleListingIds', l.id)}
                        className="h-5 w-5 shrink-0 accent-accent-teal"
                      />
                      <span className="min-w-0 flex-1 truncate text-text-primary">{l.title}</span>
                      <span className="shrink-0 tabular-nums text-text-tertiary">
                        {formatCurrency(l.price, l.currency)}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}

            {form.mode === 'TYPE' && (
              <div className="mt-3 flex flex-wrap gap-2">
                {availableTypes.map((listingType) => (
                  <Chip
                    key={listingType}
                    selected={form.eligibleTypes.includes(listingType)}
                    onClick={() => toggleIn('eligibleTypes', listingType)}
                  >
                    {getListingTypeLabel(listingType)}
                  </Chip>
                ))}
              </div>
            )}
          </fieldset>
        )}

        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={form.active}
            onChange={(e) => set({ active: e.target.checked })}
            className="mt-0.5 h-5 w-5 shrink-0 accent-accent-teal"
          />
          <span>
            <span className="block font-semibold text-text-primary">{t('active_status')}</span>
            <span className="block text-text-secondary">{t('campaign_will_be_visible_once_saved')}</span>
          </span>
        </label>
      </div>
    </Modal>
  );
};
export default CreateCampaignModal;
