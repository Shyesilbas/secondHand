import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Tag } from 'lucide-react';
import { useEnums } from '../../common/hooks/useEnums.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { selectCompact } from '../../common/components/forms/inputStyles.js';
import { adminCouponApi } from '../services/adminCouponApi.js';
import { Button, PageHeader } from '../../common/components/ui/index.js';
import { useAdminCoupons, useAdminMutation, useCouponAudienceStats } from '../hooks/useAdminQueries.js';
import { useAdminUrlFilters } from '../hooks/useAdminUrlFilters.js';
import { enumOptions } from '../constants/adminLabels.js';
import AdminQueryState from '../components/AdminQueryState.jsx';
import AdminSearchField from '../components/AdminSearchField.jsx';
import AdminCouponsTable from '../components/AdminCouponsTable.jsx';
import AdminCouponFormModal from '../components/AdminCouponFormModal.jsx';
import {
  buildCreateCouponBody,
  buildUpdateCouponBody,
  couponRowToForm,
  emptyCouponForm,
  FIRST_ORDER_PRESET,
  hasLiveAudienceStats,
  CouponFieldError,
  isDormantAudience,
  numOrUndef,
} from '../utils/couponFormUtils.js';

const DEFAULTS = { code: '', active: '', page: 0 };
const PAGE_SIZE = 20;

/** Platform coupons. The list is small and unpaged on the backend, so filtering and paging run here. */
const AdminCouponsPage = () => {
  const { t } = useTranslation();
  const { discountableListingTypes } = useEnums();
  const { showError, showSuccess } = useNotification();
  const [filters, setFilter] = useAdminUrlFilters(DEFAULTS);

  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(() => emptyCouponForm());
  const [formErrors, setFormErrors] = useState({});

  // A field edit clears the messages from the last submit, so a fixed field stops showing its error.
  const editForm = useCallback((update) => {
    setFormErrors({});
    setForm(update);
  }, []);

  const showSaveError = (title, e, fallback) => {
    const fieldErrors = e?.validationErrors;
    if (
      fieldErrors &&
      typeof fieldErrors === 'object' &&
      !Array.isArray(fieldErrors) &&
      Object.keys(fieldErrors).length
    ) {
      setFormErrors(fieldErrors);
    }
    showError(title, getErrorMessage(e, fallback));
  };

  const couponsQuery = useAdminCoupons();
  const coupons = useMemo(() => couponsQuery.data ?? [], [couponsQuery.data]);

  const effectiveDays = isDormantAudience(form.audience)
    ? Math.max(1, numOrUndef(form.inactivityDays) || 30)
    : undefined;

  const { data: audienceStats, isFetching: audienceStatsLoading } = useCouponAudienceStats(
    form.audience,
    effectiveDays,
    Boolean(modal) && hasLiveAudienceStats(form.audience),
  );

  const setAudienceSelection = useCallback(
    (value) => {
      setForm((p) => {
        if (value === 'NEVER_ORDERED_FIRST_ORDER') {
          return {
            ...p,
            audience: value,
            forAllUsers: false,
            eligibleUserIdsText: '',
            ...FIRST_ORDER_PRESET,
            title: t(FIRST_ORDER_PRESET.titleKey),
            description: t(FIRST_ORDER_PRESET.descriptionKey),
          };
        }
        if (value === 'ALL_USERS') {
          return { ...p, audience: value, forAllUsers: true, eligibleUserIdsText: '' };
        }
        if (isDormantAudience(value)) {
          return {
            ...p,
            audience: value,
            forAllUsers: false,
            eligibleUserIdsText: '',
            inactivityDays: p.inactivityDays || '30',
          };
        }
        return { ...p, audience: value, forAllUsers: false };
      });
    },
    [t],
  );

  const closeCouponModal = useCallback(() => {
    setModal(null);
    setFormErrors({});
    setForm(emptyCouponForm());
  }, []);

  const createMut = useAdminMutation((body) => adminCouponApi.create(body), {
    onSuccess: () => {
      showSuccess(t('admin_coupon_saved', 'Kaydedildi'), t('admin_coupon_created', 'Kupon oluşturuldu.'));
      closeCouponModal();
    },
    onError: (e) =>
      showSaveError(
        t('admin_coupon_create_failed', 'Kupon oluşturulamadı'),
        e,
        t('admin_coupon_create_failed_desc', 'Kupon oluşturulurken bir hata oluştu.'),
      ),
  });

  const updateMut = useAdminMutation(({ id, body }) => adminCouponApi.update(id, body), {
    onSuccess: () => {
      showSuccess(t('admin_coupon_saved', 'Kaydedildi'), t('admin_coupon_updated', 'Kupon güncellendi.'));
      closeCouponModal();
    },
    onError: (e) =>
      showSaveError(
        t('admin_coupon_update_failed', 'Kupon güncellenemedi'),
        e,
        t('admin_coupon_update_failed_desc', 'Kupon güncellenirken bir hata oluştu.'),
      ),
  });

  const openCreate = () => {
    setForm(emptyCouponForm());
    setModal('create');
  };

  const openEdit = (row) => {
    setForm(couponRowToForm(row));
    setModal({ mode: 'edit', id: row.id });
  };

  const firstOrderAudience = form.audience === 'NEVER_ORDERED_FIRST_ORDER';

  const handleSubmit = (e) => {
    e.preventDefault();
    setFormErrors({});
    try {
      if (modal === 'create') {
        createMut.mutate(buildCreateCouponBody(form, t));
      } else if (modal?.mode === 'edit') {
        updateMut.mutate({ id: modal.id, body: buildUpdateCouponBody(form, t) });
      }
    } catch (err) {
      if (err instanceof CouponFieldError) {
        setFormErrors({ [err.field]: err.message });
      } else {
        showError(t('admin_coupon_invalid', 'Form eksik veya hatalı'), err.message);
      }
    }
  };

  const toggleListingType = (typeCode) => {
    setForm((prev) => {
      const next = new Set(prev.eligibleTypes || []);
      if (next.has(typeCode)) next.delete(typeCode);
      else next.add(typeCode);
      return { ...prev, eligibleTypes: [...next] };
    });
  };

  const submitting = createMut.isPending || updateMut.isPending;
  const filtered = useMemo(() => {
    const code = filters.code.trim().toLowerCase();
    return [...coupons]
      .sort((a, b) => String(b.code || '').localeCompare(String(a.code || '')))
      .filter(
        (c) =>
          !code ||
          String(c.code || '')
            .toLowerCase()
            .includes(code),
      )
      .filter((c) => filters.active === '' || String(Boolean(c.active)) === filters.active);
  }, [coupons, filters.code, filters.active]);
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const pageRows = filtered.slice(filters.page * PAGE_SIZE, (filters.page + 1) * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('coupon_management')}
        subtitle={t('admin_only_platform_coupons')}
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            {t('new_coupon')}
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <AdminSearchField
          value={filters.code}
          onSearch={(v) => setFilter('code', v)}
          placeholder={t('filter_by_code')}
        />
        <select
          value={filters.active}
          onChange={(e) => setFilter('active', e.target.value)}
          className={selectCompact}
          aria-label={t('admin_filter_status', 'Durum')}
        >
          {enumOptions(t, 'couponActive', t('admin_all_statuses', 'Tüm durumlar')).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <AdminQueryState
        query={couponsQuery}
        isEmpty={pageRows.length === 0}
        emptyIcon={Tag}
        emptyTitle={coupons.length ? t('no_coupon_code_matches') : t('no_coupons_yet_create_one_with_new_coupo')}
        emptyDescription={
          coupons.length ? t('admin_coupon_empty_filtered', 'Seçili filtrelere uyan kupon yok.') : undefined
        }
      >
        <AdminCouponsTable
          rows={pageRows}
          page={filters.page}
          totalPages={totalPages}
          onPageChange={(p) => setFilter('page', p)}
          onOpenEdit={openEdit}
        />
      </AdminQueryState>

      <AdminCouponFormModal
        modal={modal}
        form={form}
        setForm={editForm}
        errors={formErrors}
        submitting={submitting}
        firstOrderAudience={firstOrderAudience}
        audienceStats={audienceStats}
        audienceStatsLoading={audienceStatsLoading}
        discountableListingTypes={discountableListingTypes}
        onClose={closeCouponModal}
        onSubmit={handleSubmit}
        onAudienceSelect={setAudienceSelection}
        onToggleListingType={toggleListingType}
      />
    </div>
  );
};

export default AdminCouponsPage;
