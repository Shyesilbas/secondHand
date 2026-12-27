import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { PageHeader } from '../../common/components/ui/index.js';
import { selectCompact } from '../../common/components/forms/inputStyles.js';
import { useAdminAuth } from '../context/AdminAuthContext.jsx';
import { useAdminAccountMonthlyStats, useAdminTasks } from '../hooks/useAdminQueries.js';
import { useAdminUrlFilters } from '../hooks/useAdminUrlFilters.js';
import { enumLabel, enumOptions } from '../constants/adminLabels.js';
import { fmtDateTime } from '../utils/adminFormat.js';
import { recordRoute } from '../utils/adminTaskRecords.js';
import AdminTable, { AdminCell } from '../components/AdminTable.jsx';
import AdminQueryState from '../components/AdminQueryState.jsx';
import { adminLinkClass } from '../components/AdminEntityLink.jsx';

const DEFAULTS = { taskType: '', page: 0 };

const Stat = ({ label, value }) => (
  <div className="rounded-md border border-border-light bg-background-primary p-4 shadow-sm">
    <p className="text-sm text-text-tertiary">{label}</p>
    <p className="mt-1 text-2xl font-semibold tabular-nums text-text-primary">{value}</p>
  </div>
);

/** The signed-in admin's closed tasks, newest first, with this month's and the last six months' counts. */
const AdminClosedTasksPage = () => {
  const { t } = useTranslation();
  const { admin } = useAdminAuth();
  const [filters, setFilter] = useAdminUrlFilters(DEFAULTS);

  const tasks = useAdminTasks({
    mineOnly: true,
    status: 'CLOSED',
    taskType: filters.taskType || undefined,
    page: filters.page,
    size: 20,
  });
  const months = useAdminAccountMonthlyStats(admin?.id);
  const rows = tasks.data?.content ?? [];
  const maxMonth = Math.max(1, ...(months.data ?? []).map((m) => m.closedCount));

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin_closed_title', 'Kapattığım görevler')}
        subtitle={t('admin_closed_subtitle', 'Sizin kapattığınız görevler ve aylık performansınız.')}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label={t('admin_closed_this_month', 'Bu ay')} value={admin?.monthlyClosedTasks ?? 0} />
        <Stat label={t('admin_closed_total', 'Toplam')} value={admin?.totalClosedTasks ?? 0} />
        <Stat
          label={t('admin_closed_avg', 'Ortalama çözüm süresi')}
          value={
            admin?.avgResolutionMinutes != null
              ? t('admin_minutes', '{{n}} dk', { n: Math.round(admin.avgResolutionMinutes) })
              : '-'
          }
        />
      </div>

      {months.data?.length > 0 && (
        <div className="rounded-md border border-border-light bg-background-primary p-4 shadow-sm">
          <p className="mb-3 text-sm text-text-tertiary">
            {t('admin_acc_monthly_desc', 'Son 6 ayda kapatılan görev sayıları')}
          </p>
          <div className="grid grid-cols-6 items-end gap-2">
            {months.data.map((m) => (
              <div key={m.yearMonth} className="flex flex-col items-center gap-1">
                <span className="text-sm tabular-nums text-text-secondary">{m.closedCount}</span>
                <div className="flex h-16 w-full items-end rounded-sm bg-background-secondary">
                  <div
                    className="w-full rounded-sm bg-accent-teal"
                    style={{ height: `${Math.round((m.closedCount / maxMonth) * 100)}%` }}
                  />
                </div>
                <span className="text-sm tabular-nums text-text-tertiary">{m.yearMonth}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={filters.taskType}
          onChange={(e) => setFilter('taskType', e.target.value)}
          className={selectCompact}
          aria-label={t('admin_filter_type', 'Görev tipi')}
        >
          {enumOptions(t, 'taskType', t('admin_all_types', 'Tüm tipler')).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <AdminQueryState
        query={tasks}
        isEmpty={rows.length === 0}
        emptyIcon={CheckCircle2}
        emptyTitle={t('admin_closed_empty', 'Henüz kapattığınız görev yok')}
        emptyDescription={t('admin_closed_empty_desc', 'Kapattığınız görevler burada listelenir.')}
      >
        <AdminTable
          columns={[
            { key: 'task', label: t('admin_col_task', 'Görev') },
            { key: 'record', label: t('admin_col_record', 'Kayıt') },
            { key: 'note', label: t('admin_closed_col_note', 'Çözüm notu') },
            { key: 'closed', label: t('admin_closed_col_closed', 'Kapanış'), align: 'right' },
          ]}
          page={filters.page}
          totalPages={tasks.data?.totalPages ?? 0}
          onPageChange={(p) => setFilter('page', p)}
        >
          {rows.map((task) => {
            const target = recordRoute(task);
            return (
              <tr key={task.id} className="transition-colors duration-150 hover:bg-background-secondary">
                <AdminCell className="max-w-xs">
                  <p className="truncate font-medium text-text-primary" title={task.title}>
                    {task.title}
                  </p>
                  <p className="mt-0.5 text-text-tertiary">
                    <span className="tabular-nums">{task.taskNo}</span> · {enumLabel(t, 'taskType', task.taskType)}
                  </p>
                </AdminCell>
                <AdminCell className="max-w-xs">
                  {task.reference?.referenceType ? (
                    target ? (
                      <Link to={target} className={`${adminLinkClass} inline-flex items-center gap-1`}>
                        {enumLabel(t, 'referenceType', task.reference.referenceType)}
                        {task.reference.label ? `: ${task.reference.label}` : ''}
                        <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden />
                      </Link>
                    ) : (
                      <span className="text-text-primary">
                        {enumLabel(t, 'referenceType', task.reference.referenceType)}
                      </span>
                    )
                  ) : (
                    <span className="text-text-tertiary">-</span>
                  )}
                </AdminCell>
                <AdminCell className="max-w-sm">
                  <p className="line-clamp-2 text-text-secondary" title={task.resolutionNote || ''}>
                    {task.resolutionNote || '-'}
                  </p>
                </AdminCell>
                <AdminCell align="right" className="whitespace-nowrap tabular-nums text-text-tertiary">
                  {fmtDateTime(task.closedAt)}
                </AdminCell>
              </tr>
            );
          })}
        </AdminTable>
      </AdminQueryState>
    </div>
  );
};

export default AdminClosedTasksPage;
