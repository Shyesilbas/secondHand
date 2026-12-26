import { useTranslation } from 'react-i18next';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import { Button, PageHeader } from '../../common/components/ui/index.js';
import { selectCompact } from '../../common/components/forms/inputStyles.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { adminApi } from '../services/adminApi.js';
import { useAdminMutation, useAdminOutboxEvents, useAdminOutboxSummary } from '../hooks/useAdminQueries.js';
import { useAdminUrlFilters } from '../hooks/useAdminUrlFilters.js';
import { enumLabel, enumOptions } from '../constants/adminLabels.js';
import { fmtDateTime } from '../utils/adminFormat.js';
import AdminStatusDot from '../components/AdminStatusDot.jsx';
import AdminTable, { AdminCell } from '../components/AdminTable.jsx';
import AdminQueryState from '../components/AdminQueryState.jsx';
import AdminSearchField from '../components/AdminSearchField.jsx';

const DEFAULTS = { type: 'PAYMENT', status: 'FAILED', aggregateId: '', page: 0 };
const OUTBOX_TYPES = ['PAYMENT', 'ORDER', 'ESCROW'];

/** Payment, order and escrow outbox rows; failed ones can be put back on the queue. */
const AdminOutboxPage = () => {
  const { t } = useTranslation();
  const { showSuccess, showError } = useNotification();
  const [filters, setFilter] = useAdminUrlFilters(DEFAULTS);

  const summary = useAdminOutboxSummary();
  // An id search looks at every status, so a processed or pending row is found too.
  const events = useAdminOutboxEvents({
    type: filters.type,
    status: filters.aggregateId ? undefined : filters.status || undefined,
    aggregateId: filters.aggregateId || undefined,
    page: filters.page,
    size: 20,
  });
  const rows = events.data?.content ?? [];

  const requeue = useAdminMutation(({ outboxType, eventId }) => adminApi.requeueOutboxEvent(outboxType, eventId), {
    onSuccess: () =>
      showSuccess(
        t('admin_outbox_title', 'Outbox Kuyruğu'),
        t('admin_outbox_requeue_success', 'Event yeniden kuyruğa alındı.'),
      ),
    onError: (err) =>
      showError(
        t('admin_outbox_requeue_error', 'Event yeniden kuyruğa alınamadı.'),
        getErrorMessage(err, t('admin_outbox_requeue_error', 'Event yeniden kuyruğa alınamadı.')),
      ),
  });

  const counts = summary.data
    ? {
        PAYMENT: { pending: summary.data.paymentPending, failed: summary.data.paymentFailed },
        ORDER: { pending: summary.data.orderPending, failed: summary.data.orderFailed },
        ESCROW: { pending: summary.data.escrowPending, failed: summary.data.escrowFailed },
      }
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin_outbox_title', 'Outbox Kuyruğu')}
        subtitle={t(
          'admin_outbox_desc',
          'Ödeme, sipariş ve escrow outbox kayıtlarını izleyin; başarısız olanları tek tıkla yeniden kuyruğa alın.',
        )}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {OUTBOX_TYPES.map((type) => {
          const selected = filters.type === type;
          const c = counts?.[type];
          return (
            <button
              key={type}
              type="button"
              onClick={() => setFilter('type', type)}
              aria-pressed={selected}
              className={`rounded bg-background-primary p-4 text-left shadow-sm transition ${
                selected
                  ? 'border border-accent-teal ring-1 ring-accent-teal'
                  : 'border border-border-light hover:border-border hover:shadow-md'
              }`}
            >
              <p className="text-sm font-medium text-text-primary">{enumLabel(t, 'outboxType', type)}</p>
              <p className="mt-1 flex items-center gap-4 text-sm tabular-nums">
                <span className={c?.failed > 0 ? 'font-semibold text-status-error-text' : 'text-text-tertiary'}>
                  {t('admin_outbox_failed_count', 'Başarısız: {{count}}', { count: c?.failed ?? '-' })}
                </span>
                <span className="text-text-tertiary">
                  {t('admin_outbox_pending_count', 'Bekleyen: {{count}}', { count: c?.pending ?? '-' })}
                </span>
              </p>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <AdminSearchField
          value={filters.aggregateId}
          onSearch={(v) => setFilter('aggregateId', v)}
          placeholder={t('admin_outbox_search_placeholder', 'Payment ID / Order ID / Escrow ID ile direkt ara...')}
        />
        <select
          value={filters.status}
          onChange={(e) => setFilter('status', e.target.value)}
          disabled={Boolean(filters.aggregateId)}
          className={selectCompact}
          aria-label={t('admin_filter_status', 'Durum')}
        >
          {enumOptions(t, 'outboxStatus', t('admin_all_statuses', 'Tüm durumlar')).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <AdminQueryState
        query={events}
        isEmpty={rows.length === 0}
        emptyIcon={CheckCircle2}
        emptyTitle={t('admin_outbox_empty_title', 'Kayıt bulunamadı')}
        emptyDescription={t(
          'admin_outbox_empty_desc',
          'Seçili outbox tipi ve durum filtresi için gösterilecek event bulunmuyor.',
        )}
      >
        <AdminTable
          columns={[
            { key: 'event', label: t('admin_outbox_col_event', 'Event') },
            { key: 'status', label: t('admin_outbox_col_status', 'Durum') },
            { key: 'attempts', label: t('admin_outbox_col_attempts', 'Deneme'), align: 'right' },
            { key: 'error', label: t('admin_outbox_col_error', 'Son Hata') },
            { key: 'created', label: t('admin_outbox_col_created', 'Oluşturulma'), align: 'right' },
            { key: 'action', label: '', align: 'right' },
          ]}
          page={filters.page}
          totalPages={events.data?.totalPages ?? 0}
          onPageChange={(p) => setFilter('page', p)}
        >
          {rows.map((ev) => {
            const busy = requeue.isPending && requeue.variables?.eventId === ev.id;
            return (
              <tr key={ev.id} className="transition-colors duration-150 hover:bg-background-secondary">
                <AdminCell>
                  <p className="font-medium text-text-primary">{ev.eventType}</p>
                  <p className="tabular-nums text-text-tertiary">
                    {ev.aggregateType}: {ev.aggregateId}
                  </p>
                </AdminCell>
                <AdminCell className="whitespace-nowrap">
                  <AdminStatusDot group="outboxStatus" value={ev.status} />
                </AdminCell>
                <AdminCell align="right" className="tabular-nums text-text-secondary">
                  {ev.attemptCount ?? 0} / {ev.maxAttempts ?? '-'}
                </AdminCell>
                <AdminCell className="max-w-xs">
                  <p className="truncate text-text-tertiary" title={ev.lastError || ''}>
                    {ev.lastError || '-'}
                  </p>
                </AdminCell>
                <AdminCell align="right" className="whitespace-nowrap tabular-nums text-text-tertiary">
                  {fmtDateTime(ev.createdAt)}
                </AdminCell>
                <AdminCell align="right" className="whitespace-nowrap">
                  {ev.status === 'FAILED' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy}
                      onClick={() => requeue.mutate({ outboxType: ev.outboxType, eventId: ev.id })}
                    >
                      <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden />
                      {busy
                        ? t('admin_outbox_requeueing', 'Alınıyor...')
                        : t('admin_outbox_requeue', 'Yeniden Kuyruğa Al')}
                    </Button>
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

export default AdminOutboxPage;
