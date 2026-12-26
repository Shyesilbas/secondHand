import { useTranslation } from 'react-i18next';
import { ShieldCheck, X } from 'lucide-react';
import { Button, PageHeader, Skeleton } from '../../common/components/ui/index.js';
import Pagination from '../../common/components/ui/Pagination.jsx';
import { selectCompact } from '../../common/components/forms/inputStyles.js';
import { useAdminSanctions, useAdminSanctionStats } from '../hooks/useAdminQueries.js';
import { useAdminUrlFilters } from '../hooks/useAdminUrlFilters.js';
import { enumOptions } from '../constants/adminLabels.js';
import AdminQueryState from '../components/AdminQueryState.jsx';
import AdminSanctionList from '../components/AdminSanctionList.jsx';
import AdminSearchField from '../components/AdminSearchField.jsx';

const DEFAULTS = {
  status: '',
  source: '',
  reasonCategory: '',
  scope: '',
  endingSoon: false,
  policyDeviation: false,
  query: '',
  page: 0,
};

/** Clickable counter; selecting it replaces the filters with its own. */
const StatTile = ({ label, value, active, attention, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`rounded-md border bg-background-primary px-4 py-3 text-left shadow-sm transition hover:border-border hover:shadow-md ${
      active ? 'border-accent-teal ring-1 ring-accent-teal' : 'border-border-light'
    }`}
  >
    <span className="block text-sm text-text-tertiary">{label}</span>
    <span
      className={`mt-1 block text-2xl font-semibold tabular-nums ${attention ? 'text-status-warning-text' : 'text-text-primary'}`}
    >
      {value ?? '-'}
    </span>
  </button>
);

/** Every sanction across users: pending approvals first, live search, quick filters from the counters. */
const AdminSanctionsPage = () => {
  const { t } = useTranslation();
  const [filters, setFilter] = useAdminUrlFilters(DEFAULTS);
  const stats = useAdminSanctionStats();
  const s = stats.data;

  const sanctions = useAdminSanctions({
    status: filters.status || undefined,
    source: filters.source || undefined,
    reasonCategory: filters.reasonCategory || undefined,
    accountBlock: filters.scope === 'account' ? true : filters.scope === 'actions' ? false : undefined,
    endingSoon: filters.endingSoon || undefined,
    policyDeviation: filters.policyDeviation || undefined,
    query: filters.query || undefined,
    page: filters.page,
    size: 20,
  });
  const rows = sanctions.data?.content ?? [];

  const preset = (changes) => setFilter({ ...DEFAULTS, query: filters.query, ...changes });
  const isPreset = (changes) =>
    Object.entries({ ...DEFAULTS, query: filters.query, page: filters.page, ...changes }).every(
      ([k, v]) => filters[k] === v,
    );
  const filtered = Object.entries(DEFAULTS).some(([k, v]) => k !== 'page' && k !== 'query' && filters[k] !== v);

  const tiles = [
    [
      'admin_sanctions_pending',
      'Onay bekleyen',
      s?.pendingApproval,
      { status: 'PENDING_APPROVAL' },
      (s?.pendingApproval ?? 0) > 0,
    ],
    ['admin_sanctions_active', 'Yürürlükte', s?.activeTotal, { status: 'ACTIVE' }],
    ['admin_sanctions_blocked', 'Kapalı hesap', s?.activeAccountBlocks, { status: 'ACTIVE', scope: 'account' }],
    ['admin_sanctions_ending', '24 saatte bitecek', s?.endingWithin24Hours, { endingSoon: true }],
    [
      'admin_sanctions_deviation',
      'Politikadan sapma (30 gün)',
      s?.policyDeviationsLast30Days,
      { policyDeviation: true },
    ],
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin_sanctions_title', 'Kısıtlamalar')}
        subtitle={t(
          'admin_sanctions_subtitle',
          'Tüm kullanıcıların kısıtlama kayıtları. Hesap kapatmalar ikinci bir yöneticinin onayıyla yürürlüğe girer.',
        )}
      />

      {stats.isLoading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {tiles.map(([key]) => (
            <Skeleton key={key} className="h-20" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {tiles.map(([key, fallback, value, changes, attention]) => (
            <StatTile
              key={key}
              label={t(key, fallback)}
              value={value}
              attention={attention}
              active={isPreset(changes)}
              onClick={() => preset(isPreset(changes) ? {} : changes)}
            />
          ))}
        </div>
      )}
      {s && (
        <p className="text-sm tabular-nums text-text-tertiary">
          {t('admin_sanctions_week', 'Son 7 günde {{applied}} kısıtlama başladı, {{lifted}} kaldırıldı.', {
            applied: s.appliedLast7Days,
            lifted: s.liftedLast7Days,
          })}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <AdminSearchField
          value={filters.query}
          onSearch={(q) => setFilter('query', q)}
          placeholder={t('admin_sanctions_search', 'Kısıtlama no, ad soyad, e-posta veya kullanıcı no')}
        />
        <select
          value={filters.status}
          onChange={(e) => setFilter('status', e.target.value)}
          className={selectCompact}
          aria-label={t('admin_filter_status', 'Durum')}
        >
          {enumOptions(t, 'sanctionStatus', t('admin_all_statuses', 'Tüm durumlar')).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select
          value={filters.scope}
          onChange={(e) => setFilter('scope', e.target.value)}
          className={selectCompact}
          aria-label={t('admin_sanction_mode', 'Kapsam')}
        >
          <option value="">{t('admin_sanctions_all_scopes', 'Tüm kapsamlar')}</option>
          <option value="account">{t('admin_sanction_mode_account', 'Hesabı kapat')}</option>
          <option value="actions">{t('admin_sanction_mode_actions', 'Belirli işlemleri kısıtla')}</option>
        </select>
        <select
          value={filters.reasonCategory}
          onChange={(e) => setFilter('reasonCategory', e.target.value)}
          className={selectCompact}
          aria-label={t('admin_sanction_reason', 'Gerekçe kategorisi')}
        >
          {enumOptions(t, 'sanctionReason', t('admin_sanctions_all_reasons', 'Tüm gerekçeler')).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select
          value={filters.source}
          onChange={(e) => setFilter('source', e.target.value)}
          className={selectCompact}
          aria-label={t('admin_sanctions_source', 'Kaynak')}
        >
          {enumOptions(t, 'sanctionSource', t('admin_sanctions_all_sources', 'Tüm kaynaklar')).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {filtered && (
          <Button variant="ghost" size="sm" onClick={() => preset({})}>
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            {t('admin_clear_filters', 'Filtreleri temizle')}
          </Button>
        )}
      </div>

      <AdminQueryState
        query={sanctions}
        isEmpty={rows.length === 0}
        emptyIcon={ShieldCheck}
        emptyTitle={t('admin_sanctions_none', 'Kısıtlama bulunamadı')}
        emptyDescription={t('admin_sanctions_none_desc', 'Seçili filtrelere veya aramaya uyan kayıt yok.')}
      >
        <div className={sanctions.isFetching && !sanctions.isLoading ? 'opacity-50 transition-opacity' : undefined}>
          <AdminSanctionList
            sanctions={rows}
            showUser
            title={t('admin_sanctions_results', '{{n}} kayıt', { n: sanctions.data?.totalElements ?? rows.length })}
            footer={
              (sanctions.data?.totalPages ?? 0) > 1 && (
                <div className="border-t border-border-light px-5 py-3">
                  <Pagination
                    page={filters.page}
                    totalPages={sanctions.data.totalPages}
                    onPageChange={(p) => setFilter('page', p)}
                  />
                </div>
              )
            }
          />
        </div>
      </AdminQueryState>
    </div>
  );
};

export default AdminSanctionsPage;
