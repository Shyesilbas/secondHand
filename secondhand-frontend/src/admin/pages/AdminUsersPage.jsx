import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Users } from 'lucide-react';
import { PageHeader } from '../../common/components/ui/index.js';
import { selectCompact } from '../../common/components/forms/inputStyles.js';
import { ROUTES } from '../../common/constants/routes.js';
import { useAdminUsers } from '../hooks/useAdminQueries.js';
import { useAdminUrlFilters } from '../hooks/useAdminUrlFilters.js';
import { enumOptions } from '../constants/adminLabels.js';
import { fmtDateTime, fullName } from '../utils/adminFormat.js';
import AdminStatusDot from '../components/AdminStatusDot.jsx';
import AdminTable, { AdminCell } from '../components/AdminTable.jsx';
import AdminQueryState from '../components/AdminQueryState.jsx';
import AdminSearchField from '../components/AdminSearchField.jsx';
import { adminLinkClass } from '../components/AdminEntityLink.jsx';

const DEFAULTS = { query: '', status: '', restricted: false, page: 0 };

/** User search. Account actions live on the user page, next to the user's history. */
const AdminUsersPage = () => {
  const { t } = useTranslation();
  const [filters, setFilter] = useAdminUrlFilters(DEFAULTS);

  const users = useAdminUsers({
    query: filters.query || undefined,
    status: filters.status || undefined,
    restricted: filters.restricted,
    page: filters.page,
    size: 20,
  });
  const rows = users.data?.content ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin_users_title', 'Kullanıcılar')}
        subtitle={t(
          'admin_users_subtitle',
          'Kullanıcıyı açarak geçmişini, kayıtlarını ve hesap işlemlerini tek sayfada görün.',
        )}
      />

      <div className="flex flex-wrap items-center gap-2">
        <AdminSearchField
          value={filters.query}
          onSearch={(v) => setFilter('query', v)}
          placeholder={t('admin_users_search', 'Ad, soyad, e-posta veya telefon')}
          className="relative min-w-0 flex-1 sm:max-w-sm"
        />
        <select
          value={filters.status}
          onChange={(e) => setFilter('status', e.target.value)}
          className={selectCompact}
          aria-label={t('admin_filter_status', 'Durum')}
        >
          {enumOptions(t, 'accountStatus', t('admin_all_statuses', 'Tüm durumlar')).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <label className="inline-flex h-9 items-center gap-2 px-2 text-sm text-text-secondary">
          <input
            type="checkbox"
            checked={filters.restricted}
            onChange={(e) => setFilter('restricted', e.target.checked)}
            className="h-4 w-4 accent-accent-teal"
          />
          {t('admin_users_restricted_only', 'Yalnızca kısıtlı')}
        </label>
      </div>

      <AdminQueryState
        query={users}
        isEmpty={rows.length === 0}
        emptyIcon={Users}
        emptyTitle={t('admin_users_empty', 'Kullanıcı bulunamadı')}
        emptyDescription={t('admin_users_empty_desc', 'Aramayı veya filtreleri değiştirin.')}
      >
        <AdminTable
          columns={[
            { key: 'user', label: t('admin_col_user', 'Kullanıcı') },
            { key: 'status', label: t('admin_col_status', 'Durum') },
            { key: 'restriction', label: t('admin_col_restriction', 'Kısıtlama') },
            { key: 'warnings', label: t('admin_col_warnings', 'Uyarı'), align: 'right' },
          ]}
          page={filters.page}
          totalPages={users.data?.totalPages ?? 0}
          onPageChange={(p) => setFilter('page', p)}
        >
          {rows.map((u) => (
            <tr key={u.id} className="transition-colors duration-150 hover:bg-background-secondary">
              <AdminCell className="max-w-xs">
                <Link to={ROUTES.ADMIN_USER_DETAIL(u.id)} className={`${adminLinkClass} font-medium`}>
                  {fullName(u.name, u.surname)}
                </Link>
                <p className="truncate text-text-tertiary">{u.email}</p>
              </AdminCell>
              <AdminCell>
                <AdminStatusDot group="accountStatus" value={u.accountStatus} />
              </AdminCell>
              <AdminCell>
                {u.chatRestricted || u.listingRestricted ? (
                  <span className="text-text-secondary">
                    {[
                      u.chatRestricted && t('admin_restrict_chat', 'Mesajlaşma'),
                      u.listingRestricted && t('admin_restrict_listing', 'İlan verme'),
                    ]
                      .filter(Boolean)
                      .join(', ')}
                    <span className="block tabular-nums text-text-tertiary">{fmtDateTime(u.bannedUntil)}</span>
                  </span>
                ) : (
                  <span className="text-text-tertiary">-</span>
                )}
              </AdminCell>
              <AdminCell align="right" className="tabular-nums">
                {u.warningCount}
              </AdminCell>
            </tr>
          ))}
        </AdminTable>
      </AdminQueryState>
    </div>
  );
};

export default AdminUsersPage;
