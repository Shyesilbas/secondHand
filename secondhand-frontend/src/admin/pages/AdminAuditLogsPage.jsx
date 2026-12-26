import { useTranslation } from 'react-i18next';
import { FileSearch, X } from 'lucide-react';
import { Button, PageHeader } from '../../common/components/ui/index.js';
import { selectCompact } from '../../common/components/forms/inputStyles.js';
import { useAdminAuditLogs } from '../hooks/useAdminQueries.js';
import { useAdminUrlFilters } from '../hooks/useAdminUrlFilters.js';
import { enumLabel, enumOptions } from '../constants/adminLabels.js';
import { fmtDateTime } from '../utils/adminFormat.js';
import { auditActionLabel, parseAuditDetails } from '../utils/adminAuditActions.js';
import AdminStatusDot from '../components/AdminStatusDot.jsx';
import AdminTable, { AdminCell } from '../components/AdminTable.jsx';
import AdminQueryState from '../components/AdminQueryState.jsx';
import AdminSearchField from '../components/AdminSearchField.jsx';
import { AdminUserLink } from '../components/AdminEntityLink.jsx';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULTS = { email: '', eventType: '', page: 0 };

/** Sign-ins, security events and admin actions, by user email or event type. */
const AdminAuditLogsPage = () => {
  const { t } = useTranslation();
  const [filters, setFilter] = useAdminUrlFilters(DEFAULTS);

  // The endpoint looks a user up by exact email, so only a full address is applied; an email filter
  // replaces the event type filter (the backend serves one at a time).
  const email = EMAIL_PATTERN.test(filters.email) ? filters.email : '';
  const logs = useAdminAuditLogs({
    email: email || undefined,
    eventType: email ? undefined : filters.eventType || undefined,
    page: filters.page,
    size: 20,
  });
  const rows = logs.data?.content ?? [];
  const filtered = filters.email || filters.eventType;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin_audit_title', 'Denetim Kayıtları')}
        subtitle={t(
          'admin_audit_desc',
          'Kullanıcı girişleri, güvenlik olayları ve sistem aksiyonlarını tarihe, kullanıcıya veya olay tipine göre inceleyin.',
        )}
      />

      <div className="flex flex-wrap items-center gap-2">
        <AdminSearchField
          value={filters.email}
          onSearch={(v) => setFilter({ email: v.trim(), eventType: '' })}
          placeholder={t('admin_audit_email_placeholder', 'Kullanıcının tam e-posta adresi')}
          className="relative min-w-0 flex-1 sm:max-w-sm"
        />
        <select
          value={filters.eventType}
          onChange={(e) => setFilter({ eventType: e.target.value, email: '' })}
          className={selectCompact}
          aria-label={t('admin_audit_event_type_aria', 'Olay tipi filtresi')}
        >
          {enumOptions(t, 'auditEventType', t('admin_audit_all_types', 'Tüm olay tipleri')).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {filtered && (
          <Button variant="ghost" size="sm" onClick={() => setFilter({ email: '', eventType: '' })}>
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            {t('clear', 'Temizle')}
          </Button>
        )}
      </div>
      {filters.email && !email && (
        <p className="text-sm text-text-tertiary">
          {t('admin_audit_email_hint', 'Kayıtlar tam e-posta adresiyle aranır; adres tamamlanınca liste süzülür.')}
        </p>
      )}

      <AdminQueryState
        query={logs}
        isEmpty={rows.length === 0}
        emptyIcon={FileSearch}
        emptyTitle={t('admin_audit_empty_title', 'Denetim kaydı bulunamadı')}
        emptyDescription={t('admin_audit_empty_desc', 'Seçili filtrelere uyan herhangi bir denetim kaydı yok.')}
      >
        <AdminTable
          columns={[
            { key: 'time', label: t('admin_audit_col_time', 'Tarih') },
            { key: 'user', label: t('admin_audit_col_user', 'Kullanıcı') },
            { key: 'event', label: t('admin_audit_col_event', 'Olay') },
            { key: 'status', label: t('admin_audit_col_status', 'Durum') },
            { key: 'ip', label: t('admin_audit_col_ip', 'IP') },
          ]}
          page={filters.page}
          totalPages={logs.data?.totalPages ?? 0}
          onPageChange={(p) => setFilter('page', p)}
        >
          {rows.map((row) => {
            const parsed = parseAuditDetails(row.details);
            const note = parsed.reason || parsed.text || row.errorMessage;
            return (
              <tr key={row.id} className="transition-colors duration-150 hover:bg-background-secondary">
                <AdminCell className="whitespace-nowrap tabular-nums text-text-tertiary">
                  {fmtDateTime(row.createdAt)}
                </AdminCell>
                <AdminCell className="max-w-[14rem]">
                  {row.userId ? (
                    <AdminUserLink id={row.userId} label={row.userEmail} className="truncate" />
                  ) : (
                    <span className="text-text-primary">{row.userEmail || '-'}</span>
                  )}
                </AdminCell>
                <AdminCell className="max-w-md">
                  <p className="font-medium text-text-primary">
                    {parsed.action ? auditActionLabel(t, parsed.action) : enumLabel(t, 'auditEventType', row.eventType)}
                  </p>
                  {parsed.target && <p className="tabular-nums text-text-tertiary">{parsed.target}</p>}
                  {note && (
                    <p className="mt-0.5 line-clamp-2 text-text-secondary" title={note}>
                      {note}
                    </p>
                  )}
                </AdminCell>
                <AdminCell>
                  <AdminStatusDot group="auditEventStatus" value={row.eventStatus} />
                </AdminCell>
                <AdminCell className="whitespace-nowrap tabular-nums text-text-tertiary">
                  {row.ipAddress || '-'}
                </AdminCell>
              </tr>
            );
          })}
        </AdminTable>
      </AdminQueryState>
    </div>
  );
};

export default AdminAuditLogsPage;
