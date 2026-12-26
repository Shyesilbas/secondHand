import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { LifeBuoy, X } from 'lucide-react';
import { Button, PageHeader } from '../../common/components/ui/index.js';
import { selectCompact } from '../../common/components/forms/inputStyles.js';
import { ROUTES } from '../../common/constants/routes.js';
import { useAdminSupportRequests } from '../hooks/useAdminQueries.js';
import { useAdminUrlFilters } from '../hooks/useAdminUrlFilters.js';
import { enumLabel, enumOptions, openStatusOptions } from '../constants/adminLabels.js';
import { fmtDateTime, remainingSla } from '../utils/adminFormat.js';
import AdminStatusDot from '../components/AdminStatusDot.jsx';
import AdminTable, { AdminCell } from '../components/AdminTable.jsx';
import AdminQueryState from '../components/AdminQueryState.jsx';
import AdminSearchField from '../components/AdminSearchField.jsx';
import { AdminOrderLink, AdminUserLink, adminLinkClass } from '../components/AdminEntityLink.jsx';

const DEFAULTS = { status: '', category: '', userId: '', orderId: '', query: '', page: 0 };

/** Help requests users raised from their orders and payment records. */
const AdminSupportPage = () => {
  const { t } = useTranslation();
  const [filters, setFilter] = useAdminUrlFilters(DEFAULTS);

  const requests = useAdminSupportRequests({
    status: filters.status || undefined,
    category: filters.category || undefined,
    userId: filters.userId || undefined,
    orderId: filters.orderId || undefined,
    query: filters.query || undefined,
    page: filters.page,
    size: 20,
  });
  const rows = requests.data?.content ?? [];
  const scoped = filters.userId || filters.orderId;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin_support_title', 'Yardım talepleri')}
        subtitle={t(
          'admin_support_subtitle',
          'Kullanıcıların sipariş ve ödeme kayıtlarından gönderdiği talepler. Yanıt verdiğinizde görev kapanır ve kullanıcı bilgilendirilir.',
        )}
      />

      <div className="flex flex-wrap items-center gap-2">
        <AdminSearchField
          value={filters.query}
          onSearch={(v) => setFilter('query', v)}
          placeholder={t('admin_support_search', 'Talep no, kullanıcı, sipariş no veya ödeme referansı')}
          className="relative min-w-0 flex-1 sm:max-w-sm"
        />
        <select
          value={filters.status}
          onChange={(e) => setFilter('status', e.target.value)}
          className={selectCompact}
          aria-label={t('admin_filter_status', 'Durum')}
        >
          {openStatusOptions(t, 'supportStatus', t('admin_all_statuses', 'Tüm durumlar')).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select
          value={filters.category}
          onChange={(e) => setFilter('category', e.target.value)}
          className={selectCompact}
          aria-label={t('admin_filter_category', 'Kategori')}
        >
          {enumOptions(t, 'supportCategory', t('admin_all_categories', 'Tüm kategoriler')).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {scoped && (
          <Button variant="ghost" size="sm" onClick={() => setFilter({ userId: '', orderId: '' })}>
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            {filters.orderId
              ? t('admin_scope_order', 'Tek sipariş')
              : t('admin_scope_user', 'Kullanıcı #{{id}}', { id: filters.userId })}
          </Button>
        )}
      </div>

      <AdminQueryState
        query={requests}
        isEmpty={rows.length === 0}
        emptyIcon={LifeBuoy}
        emptyTitle={t('admin_support_empty', 'Yardım talebi yok')}
        emptyDescription={t('admin_support_empty_desc', 'Seçili filtrelere uyan talep bulunamadı.')}
      >
        <AdminTable
          columns={[
            { key: 'request', label: t('admin_col_request', 'Talep') },
            { key: 'user', label: t('admin_col_user', 'Kullanıcı') },
            { key: 'record', label: t('admin_col_record', 'Kayıt') },
            { key: 'status', label: t('admin_col_status', 'Durum') },
            { key: 'handler', label: t('admin_col_handler', 'Sorumlu') },
          ]}
          page={filters.page}
          totalPages={requests.data?.totalPages ?? 0}
          onPageChange={(p) => setFilter('page', p)}
        >
          {rows.map((r) => {
            const sla = remainingSla(t, r.task?.dueAt, r.status);
            return (
              <tr key={r.id} className="transition-colors duration-150 hover:bg-background-secondary">
                <AdminCell className="max-w-sm">
                  <Link to={ROUTES.ADMIN_SUPPORT_DETAIL(r.id)} className={`${adminLinkClass} font-medium tabular-nums`}>
                    {r.requestNo}
                  </Link>
                  <span className="text-text-tertiary"> · {enumLabel(t, 'supportCategory', r.category)}</span>
                  <p className="mt-0.5 line-clamp-2 text-text-secondary">{r.messagePreview}</p>
                  <p className="mt-0.5 tabular-nums text-text-tertiary">{fmtDateTime(r.createdAt)}</p>
                </AdminCell>
                <AdminCell className="max-w-[14rem]">
                  <AdminUserLink id={r.userId} label={r.userName || r.userEmail} />
                  <p className="truncate text-text-tertiary">{r.userEmail}</p>
                </AdminCell>
                <AdminCell>
                  <span className="text-text-tertiary">{enumLabel(t, 'supportSubject', r.subjectType)}: </span>
                  {r.orderNumber ? (
                    <AdminOrderLink orderNumber={r.orderNumber} />
                  ) : (
                    <span className="tabular-nums">{String(r.paymentId || '').slice(0, 8)}</span>
                  )}
                  {r.itemCount > 0 && (
                    <span className="block text-text-tertiary">
                      {t('admin_support_items', '{{n}} kalem', { n: r.itemCount })}
                    </span>
                  )}
                </AdminCell>
                <AdminCell>
                  <AdminStatusDot group="supportStatus" value={r.status} />
                </AdminCell>
                <AdminCell className="whitespace-nowrap">
                  <span className="text-text-primary">
                    {r.task?.assignedAdminName || t('admin_task_pool', 'Havuz')}
                  </span>
                  {sla && (
                    <span
                      className={`block tabular-nums ${sla.overdue ? 'text-status-error-text' : 'text-text-tertiary'}`}
                    >
                      {sla.text}
                    </span>
                  )}
                </AdminCell>
              </tr>
            );
          })}
        </AdminTable>
      </AdminQueryState>
    </div>
  );
};

export default AdminSupportPage;
