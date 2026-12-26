import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ShieldAlert, X } from 'lucide-react';
import { Button, PageHeader, Tabs } from '../../common/components/ui/index.js';
import { selectCompact } from '../../common/components/forms/inputStyles.js';
import { ROUTES } from '../../common/constants/routes.js';
import { useAdminAppeals, useAdminComplaints } from '../hooks/useAdminQueries.js';
import { useAdminUrlFilters } from '../hooks/useAdminUrlFilters.js';
import { enumLabel, enumOptions, openStatusOptions } from '../constants/adminLabels.js';
import { fmtDateTime, remainingSla } from '../utils/adminFormat.js';
import AdminStatusDot from '../components/AdminStatusDot.jsx';
import AdminTable, { AdminCell } from '../components/AdminTable.jsx';
import AdminQueryState from '../components/AdminQueryState.jsx';
import { AdminListingLink, AdminUserLink, adminLinkClass } from '../components/AdminEntityLink.jsx';

const DEFAULTS = { tab: 'complaints', status: '', appealStatus: 'PENDING', userId: '', listingId: '', page: 0 };

const TaskCell = ({ task }) => {
  const { t } = useTranslation();
  if (!task) return <span className="text-text-tertiary">-</span>;
  const sla = remainingSla(t, task.dueAt, task.status);
  return (
    <div className="whitespace-nowrap text-sm">
      <span className="text-text-primary">{task.assignedAdminName || t('admin_task_pool', 'Havuz')}</span>
      {sla && (
        <span className={`block tabular-nums ${sla.overdue ? 'text-status-error-text' : 'text-text-tertiary'}`}>
          {sla.text}
        </span>
      )}
    </div>
  );
};

/** Complaint and appeal queues. Every row opens the complaint case, where the decision is taken. */
const AdminModerationPage = () => {
  const { t } = useTranslation();
  const [filters, setFilter] = useAdminUrlFilters(DEFAULTS);
  const isComplaints = filters.tab === 'complaints';

  const complaints = useAdminComplaints(
    {
      status: filters.status || undefined,
      userId: filters.userId || undefined,
      listingId: filters.listingId || undefined,
      page: filters.page,
      size: 20,
    },
    { enabled: isComplaints },
  );
  const appeals = useAdminAppeals(
    { status: filters.appealStatus || undefined, userId: filters.userId || undefined, page: filters.page, size: 20 },
    { enabled: !isComplaints },
  );

  const scoped = filters.userId || filters.listingId;
  const clearScope = () => setFilter({ userId: '', listingId: '' });

  const complaintRows = complaints.data?.content ?? [];
  const appealRows = appeals.data?.content ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin_moderation_title', 'Şikayet ve itirazlar')}
        subtitle={t(
          'admin_moderation_subtitle',
          'Bekleyen kayıtlar müsait yöneticilere atanır; iki saat içinde ele alınmayanları Aura AI devralır.',
        )}
      />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <Tabs
          items={[
            { key: 'complaints', label: t('admin_mod_tab_complaints', 'Şikayetler') },
            { key: 'appeals', label: t('admin_mod_tab_appeals', 'İtirazlar') },
          ]}
          activeKey={filters.tab}
          onChange={(key) => setFilter('tab', key)}
          ariaLabel={t('admin_mod_tabs_aria', 'Moderasyon kuyruğu')}
        />
        <div className="flex flex-wrap items-center gap-2">
          {scoped && (
            <Button variant="ghost" size="sm" onClick={clearScope}>
              <X className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              {filters.listingId
                ? t('admin_scope_listing', 'Tek ilan')
                : t('admin_scope_user', 'Kullanıcı #{{id}}', { id: filters.userId })}
            </Button>
          )}
          {isComplaints ? (
            <select
              value={filters.status}
              onChange={(e) => setFilter('status', e.target.value)}
              className={selectCompact}
              aria-label={t('admin_filter_status', 'Durum')}
            >
              {openStatusOptions(t, 'complaintStatus', t('admin_all_statuses', 'Tüm durumlar')).map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          ) : (
            <select
              value={filters.appealStatus}
              onChange={(e) => setFilter('appealStatus', e.target.value)}
              className={selectCompact}
              aria-label={t('admin_filter_status', 'Durum')}
            >
              {enumOptions(t, 'appealStatus', t('admin_all_statuses', 'Tüm durumlar'))
                .filter((o) => o.value !== 'NONE')
                .map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
            </select>
          )}
        </div>
      </div>

      {isComplaints ? (
        <AdminQueryState
          query={complaints}
          isEmpty={complaintRows.length === 0}
          emptyIcon={ShieldAlert}
          emptyTitle={t('admin_complaints_empty', 'Şikayet yok')}
          emptyDescription={t('admin_complaints_empty_desc', 'Seçili filtreye uyan şikayet bulunamadı.')}
        >
          <AdminTable
            columns={[
              { key: 'reason', label: t('admin_col_complaint', 'Şikayet') },
              { key: 'parties', label: t('admin_col_parties', 'Taraflar') },
              { key: 'status', label: t('admin_col_status', 'Durum') },
              { key: 'task', label: t('admin_col_handler', 'Sorumlu') },
              { key: 'open', label: '', align: 'right' },
            ]}
            page={filters.page}
            totalPages={complaints.data?.totalPages ?? 0}
            onPageChange={(p) => setFilter('page', p)}
          >
            {complaintRows.map((c) => (
              <tr key={c.id} className="transition-colors duration-150 hover:bg-background-secondary">
                <AdminCell className="max-w-xs">
                  <Link to={ROUTES.ADMIN_COMPLAINT_CASE(c.id)} className={`${adminLinkClass} font-medium`}>
                    {c.reason || t('admin_complaint_untitled', 'Şikayet')}
                  </Link>
                  <p className="mt-0.5 truncate text-text-tertiary">
                    {c.listingComplaint ? (
                      <AdminListingLink id={c.listingId} listingNo={c.listingNo} title={c.listingTitle} />
                    ) : c.hasReportedMessage ? (
                      t('admin_complaint_message', 'Mesaj şikayeti')
                    ) : (
                      t('admin_complaint_user', 'Kullanıcı şikayeti')
                    )}
                    {' · '}
                    <span className="tabular-nums">{fmtDateTime(c.createdAt)}</span>
                  </p>
                </AdminCell>
                <AdminCell className="max-w-xs">
                  <p className="truncate">
                    <span className="text-text-tertiary">{t('admin_against', 'Hakkında')}: </span>
                    <AdminUserLink id={c.complainedUserId} label={c.complainedUserEmail} />
                  </p>
                  <p className="truncate">
                    <span className="text-text-tertiary">{t('admin_by', 'Bildiren')}: </span>
                    <AdminUserLink id={c.complainerId} label={c.complainerEmail} />
                  </p>
                </AdminCell>
                <AdminCell>
                  <AdminStatusDot group="complaintStatus" value={c.status} />
                  {c.penaltyAction && c.penaltyAction !== 'NONE' && (
                    <span className="block text-text-tertiary">{enumLabel(t, 'penalty', c.penaltyAction)}</span>
                  )}
                  {c.appealStatus && c.appealStatus !== 'NONE' && (
                    <span className="block text-text-tertiary">{enumLabel(t, 'appealStatus', c.appealStatus)}</span>
                  )}
                </AdminCell>
                <AdminCell>
                  <TaskCell task={c.task} />
                </AdminCell>
                <AdminCell align="right">
                  <Link to={ROUTES.ADMIN_COMPLAINT_CASE(c.id)} className={adminLinkClass}>
                    {t('admin_open_case', 'İncele')}
                  </Link>
                </AdminCell>
              </tr>
            ))}
          </AdminTable>
        </AdminQueryState>
      ) : (
        <AdminQueryState
          query={appeals}
          isEmpty={appealRows.length === 0}
          emptyIcon={ShieldAlert}
          emptyTitle={t('admin_appeals_empty', 'İtiraz yok')}
          emptyDescription={t('admin_appeals_empty_desc', 'Seçili filtreye uyan itiraz bulunamadı.')}
        >
          <AdminTable
            columns={[
              { key: 'appeal', label: t('admin_col_appeal', 'İtiraz') },
              { key: 'penalty', label: t('admin_col_penalty', 'İtiraz edilen karar') },
              { key: 'status', label: t('admin_col_status', 'Durum') },
              { key: 'task', label: t('admin_col_handler', 'Sorumlu') },
              { key: 'open', label: '', align: 'right' },
            ]}
            page={filters.page}
            totalPages={appeals.data?.totalPages ?? 0}
            onPageChange={(p) => setFilter('page', p)}
          >
            {appealRows.map((a) => (
              <tr key={a.complaintId} className="transition-colors duration-150 hover:bg-background-secondary">
                <AdminCell className="max-w-sm">
                  <AdminUserLink id={a.appellantId} label={a.appellantEmail} className="font-medium" />
                  <p className="mt-0.5 line-clamp-2 text-text-secondary">{a.appealReason}</p>
                  <p className="mt-0.5 tabular-nums text-text-tertiary">{fmtDateTime(a.appealSubmittedAt)}</p>
                </AdminCell>
                <AdminCell className="max-w-xs">
                  <p className="text-text-primary">{enumLabel(t, 'penalty', a.originalPenalty)}</p>
                  <p className="truncate text-text-tertiary">
                    {a.complaintReason}
                    {a.listingTitle ? ` · ${a.listingTitle}` : ''}
                  </p>
                </AdminCell>
                <AdminCell>
                  <AdminStatusDot group="appealStatus" value={a.appealStatus} />
                </AdminCell>
                <AdminCell>
                  <TaskCell task={a.task} />
                </AdminCell>
                <AdminCell align="right">
                  <Link to={ROUTES.ADMIN_COMPLAINT_CASE(a.complaintId)} className={adminLinkClass}>
                    {t('admin_open_case', 'İncele')}
                  </Link>
                </AdminCell>
              </tr>
            ))}
          </AdminTable>
        </AdminQueryState>
      )}
    </div>
  );
};

export default AdminModerationPage;
