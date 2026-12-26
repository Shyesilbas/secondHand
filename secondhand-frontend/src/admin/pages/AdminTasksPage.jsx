import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, CheckCircle2, ClipboardList, Clock, Plus, UserCheck, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Alert, Button, Modal, PageHeader, Tabs } from '../../common/components/ui/index.js';
import { inputNormal, selectCompact } from '../../common/components/forms/inputStyles.js';
import { buttonClasses } from '../../common/components/ui/Button.jsx';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { adminApi } from '../services/adminApi.js';
import { useAdminAuth } from '../context/AdminAuthContext.jsx';
import { useAdminMutation, useAdminTasks } from '../hooks/useAdminQueries.js';
import { useAdminUrlFilters } from '../hooks/useAdminUrlFilters.js';
import { enumLabel, enumOptions } from '../constants/adminLabels.js';
import { fmtDateTime, remainingSla } from '../utils/adminFormat.js';
import { recordRoute, referenceGroup } from '../utils/adminTaskRecords.js';
import AdminStatusDot from '../components/AdminStatusDot.jsx';
import AdminTable, { AdminCell } from '../components/AdminTable.jsx';
import AdminQueryState from '../components/AdminQueryState.jsx';
import AdminActionReasonModal from '../components/AdminActionReasonModal.jsx';
import AdminAssignTaskModal from '../components/AdminAssignTaskModal.jsx';
import { AdminUserLink } from '../components/AdminEntityLink.jsx';

const DEFAULTS = { view: 'mine', status: '', taskType: '', assignedAdminId: '', page: 0 };
const EMPTY_TASK = { taskType: 'GENERAL', priority: 'NORMAL', title: '', description: '' };

const AdminTasksPage = () => {
  const { t } = useTranslation();
  const { admin } = useAdminAuth();
  const { showSuccess, showError } = useNotification();
  const [filters, setFilter] = useAdminUrlFilters(DEFAULTS);
  const [createOpen, setCreateOpen] = useState(false);
  const [newTask, setNewTask] = useState(EMPTY_TASK);
  const [closingTask, setClosingTask] = useState(null);
  const [assigningTask, setAssigningTask] = useState(null);

  // "Mine" is the work queue: closed tasks live on the closed-tasks page, so only open and claimed ones show here.
  const mineView = filters.view === 'mine';
  const tasks = useAdminTasks({
    mineOnly: mineView,
    open: mineView,
    unassignedOnly: filters.view === 'pool',
    status: filters.status || undefined,
    taskType: filters.taskType || undefined,
    assignedAdminId: filters.view === 'all' ? filters.assignedAdminId || undefined : undefined,
    page: filters.page,
    size: 20,
  });

  const fail = (title, fallback) => (err) => showError(title, getErrorMessage(err, fallback));

  const claim = useAdminMutation((task) => adminApi.claimTask(task.id), {
    onSuccess: () =>
      showSuccess(
        t('admin_task_claimed_title', 'Görev üstlenildi'),
        t('admin_task_claimed', 'Kayıt artık sizin üzerinizde.'),
      ),
    onError: fail(
      t('admin_task_claim_error_title', 'Üstlenilemedi'),
      t('admin_task_claim_error', 'Görev üstlenilemedi.'),
    ),
  });

  const close = useAdminMutation(({ id, resolutionNote }) => adminApi.closeTask(id, { resolutionNote }), {
    onSuccess: () => {
      setClosingTask(null);
      showSuccess(
        t('admin_task_closed_title', 'Görev kapatıldı'),
        t('admin_task_closed', 'Aylık istatistiğinize işlendi.'),
      );
    },
    onError: fail(
      t('admin_task_close_error_title', 'Kapatılamadı'),
      t('admin_task_close_error', 'Görev kapatılamadı.'),
    ),
  });

  const create = useAdminMutation((payload) => adminApi.createTask(payload), {
    onSuccess: () => {
      setCreateOpen(false);
      setNewTask(EMPTY_TASK);
      showSuccess(
        t('admin_task_created_title', 'Görev oluşturuldu'),
        t('admin_task_created', 'Uygun bir yöneticiye atanacak.'),
      );
    },
  });

  const rows = tasks.data?.content ?? [];
  const viewTabs = [
    { key: 'mine', label: t('admin_tasks_view_mine', 'Bana atananlar') },
    { key: 'pool', label: t('admin_tasks_view_pool', 'Atanmamış havuz') },
    { key: 'all', label: t('admin_tasks_view_all', 'Tüm görevler') },
  ];

  const columns = [
    { key: 'task', label: t('admin_task_col_task', 'Görev') },
    { key: 'record', label: t('admin_task_col_record', 'Kayıt') },
    { key: 'status', label: t('admin_task_col_status', 'Durum') },
    { key: 'assignee', label: t('admin_task_col_assignee', 'Atanan') },
    { key: 'sla', label: t('admin_task_col_sla', 'Süre') },
    { key: 'actions', label: '', align: 'right' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin_tasks_title', 'Görevler')}
        subtitle={t(
          'admin_tasks_subtitle',
          'Şikayet, itiraz ve yardım talepleri müsait yöneticilere otomatik atanır. Kayıt bağlantılı görevler kaydın kendi sayfasındaki kararla kapanır.',
        )}
        actions={
          <Button
            size="sm"
            onClick={() => {
              create.reset();
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            {t('admin_task_new', 'Yeni görev')}
          </Button>
        }
      />

      {admin?.availability !== 'AVAILABLE' && filters.view !== 'all' && (
        <Alert
          type="info"
          message={t(
            'admin_tasks_not_available_hint',
            'Durumunuz müsait değil; size yeni görev atanmaz. Menünün altındaki durum seçiciden müsait olarak işaretleyebilirsiniz.',
          )}
        />
      )}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <Tabs
          items={viewTabs}
          activeKey={filters.view}
          onChange={(key) => setFilter({ view: key, status: '' })}
          ariaLabel={t('admin_tasks_view_aria', 'Görev görünümü')}
        />
        <div className="flex flex-wrap gap-2">
          <select
            value={filters.status}
            onChange={(e) => setFilter('status', e.target.value)}
            className={selectCompact}
            aria-label={t('admin_tasks_filter_status', 'Durum filtresi')}
          >
            {enumOptions(
              t,
              'taskStatus',
              mineView ? t('admin_tasks_all_open', 'Tüm açık görevler') : t('admin_all_statuses', 'Tüm durumlar'),
            )
              .filter((o) => !mineView || o.value === '' || o.value === 'OPEN' || o.value === 'IN_PROGRESS')
              .map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
          </select>
          <select
            value={filters.taskType}
            onChange={(e) => setFilter('taskType', e.target.value)}
            className={selectCompact}
            aria-label={t('admin_tasks_filter_type', 'Tip filtresi')}
          >
            {enumOptions(t, 'taskType', t('admin_all_types', 'Tüm tipler')).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <AdminQueryState
        query={tasks}
        isEmpty={rows.length === 0}
        emptyIcon={ClipboardList}
        emptyTitle={t('admin_tasks_empty_title', 'Gösterilecek görev yok')}
        emptyDescription={
          filters.view === 'mine'
            ? t('admin_tasks_empty_mine', 'Şu an size atanmış açık görev yok.')
            : t('admin_tasks_empty_desc', 'Seçili filtrelere uyan görev bulunamadı.')
        }
      >
        <AdminTable
          columns={columns}
          page={filters.page}
          totalPages={tasks.data?.totalPages ?? 0}
          onPageChange={(p) => setFilter('page', p)}
        >
          {rows.map((task) => {
            const live = task.status === 'OPEN' || task.status === 'IN_PROGRESS';
            const mine = task.assignedAdminId === admin?.id;
            const excluded = task.excludedAdminId != null && task.excludedAdminId === admin?.id;
            const canClaim = task.status === 'OPEN' && (!task.assignedAdminId || mine) && !excluded;
            const target = recordRoute(task);
            const sla = remainingSla(t, task.dueAt, task.status);
            return (
              <tr key={task.id} className="transition-colors duration-150 hover:bg-background-secondary">
                <AdminCell className="max-w-xs">
                  <p className="truncate font-medium text-text-primary" title={task.title}>
                    {task.title}
                  </p>
                  <p className="mt-0.5 text-sm text-text-tertiary">
                    <span className="tabular-nums">{task.taskNo}</span>
                    {' · '}
                    {enumLabel(t, 'taskType', task.taskType)}
                    {task.priority === 'HIGH' || task.priority === 'URGENT'
                      ? ` · ${enumLabel(t, 'priority', task.priority)}`
                      : ''}
                  </p>
                  {task.resolutionNote && (
                    <p className="mt-0.5 truncate text-sm text-text-tertiary" title={task.resolutionNote}>
                      {task.resolutionNote}
                    </p>
                  )}
                </AdminCell>
                <AdminCell className="max-w-xs">
                  {task.reference?.referenceType ? (
                    <div className="min-w-0">
                      <p className="truncate text-text-primary" title={task.reference.label}>
                        {enumLabel(t, 'referenceType', task.reference.referenceType)}
                        {task.reference.label ? `: ${task.reference.label}` : ''}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm">
                        {task.reference.state && (
                          <AdminStatusDot group={referenceGroup(task)} value={task.reference.state} />
                        )}
                        {task.reference.subjectUserId && (
                          <AdminUserLink id={task.reference.subjectUserId} label={task.reference.subjectUserEmail} />
                        )}
                      </div>
                    </div>
                  ) : (
                    <span className="text-text-tertiary">-</span>
                  )}
                </AdminCell>
                <AdminCell>
                  <AdminStatusDot group="taskStatus" value={task.status} />
                </AdminCell>
                <AdminCell>
                  {task.assignedAdminName ? (
                    <span className="whitespace-nowrap text-text-primary">
                      {mine ? t('admin_task_you', 'Siz') : task.assignedAdminName}
                    </span>
                  ) : (
                    <span className="text-text-tertiary">{t('admin_task_pool', 'Havuz')}</span>
                  )}
                </AdminCell>
                <AdminCell className="whitespace-nowrap tabular-nums">
                  {sla ? (
                    <span
                      className={`inline-flex items-center gap-1 ${sla.overdue ? 'text-status-error-text' : 'text-status-warning-text'}`}
                    >
                      <Clock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden />
                      {sla.text}
                    </span>
                  ) : (
                    <span className="text-text-tertiary">{fmtDateTime(task.closedAt || task.createdAt)}</span>
                  )}
                </AdminCell>
                <AdminCell align="right" className="whitespace-nowrap">
                  <div className="inline-flex items-center gap-1">
                    {live && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setAssigningTask(task)}
                        aria-label={t('admin_task_reassign', 'Yeniden ata')}
                        title={t('admin_task_reassign', 'Yeniden ata')}
                      >
                        <UserPlus className="h-4 w-4" strokeWidth={1.5} />
                      </Button>
                    )}
                    {canClaim && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={claim.isPending}
                        onClick={() => claim.mutate(task)}
                      >
                        <UserCheck className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                        {t('admin_task_claim', 'Üstlen')}
                      </Button>
                    )}
                    {target ? (
                      <Link to={target} className={buttonClasses(live && !canClaim ? 'primary' : 'secondary', 'sm')}>
                        {t('admin_task_open_record', 'Kaydı aç')}
                        <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                      </Link>
                    ) : (
                      live &&
                      task.manuallyClosable && (
                        <Button size="sm" onClick={() => setClosingTask(task)}>
                          <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                          {t('admin_task_close', 'Kapat')}
                        </Button>
                      )
                    )}
                  </div>
                </AdminCell>
              </tr>
            );
          })}
        </AdminTable>
      </AdminQueryState>

      <Modal
        isOpen={createOpen}
        onClose={create.isPending ? () => {} : () => setCreateOpen(false)}
        title={t('admin_task_create_title', 'Yeni yönetici görevi')}
        footer={
          <>
            <Button variant="soft" onClick={() => setCreateOpen(false)} disabled={create.isPending}>
              {t('cancel', 'Vazgeç')}
            </Button>
            <Button
              disabled={create.isPending || !newTask.title.trim()}
              onClick={() =>
                create.mutate({
                  taskType: newTask.taskType,
                  priority: newTask.priority,
                  title: newTask.title.trim(),
                  description: newTask.description.trim() || null,
                })
              }
            >
              {create.isPending ? t('saving', 'Kaydediliyor...') : t('admin_task_create_submit', 'Görevi oluştur')}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="new-task-type" className="mb-1.5 block text-sm font-semibold text-text-primary">
                {t('admin_task_type_label', 'Görev tipi')}
              </label>
              <select
                id="new-task-type"
                value={newTask.taskType}
                onChange={(e) => setNewTask((p) => ({ ...p, taskType: e.target.value }))}
                className={inputNormal}
              >
                {['GENERAL', 'LISTING_MODERATION', 'OUTBOX_RECOVERY'].map((v) => (
                  <option key={v} value={v}>
                    {enumLabel(t, 'taskType', v)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="new-task-priority" className="mb-1.5 block text-sm font-semibold text-text-primary">
                {t('admin_task_priority_label', 'Öncelik')}
              </label>
              <select
                id="new-task-priority"
                value={newTask.priority}
                onChange={(e) => setNewTask((p) => ({ ...p, priority: e.target.value }))}
                className={inputNormal}
              >
                {enumOptions(t, 'priority').map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="new-task-title" className="mb-1.5 block text-sm font-semibold text-text-primary">
              {t('admin_task_title_label', 'Başlık')}
            </label>
            <input
              id="new-task-title"
              type="text"
              maxLength={200}
              value={newTask.title}
              onChange={(e) => setNewTask((p) => ({ ...p, title: e.target.value }))}
              placeholder={t('admin_task_title_placeholder', 'Örn: Şüpheli satıcıyı incele')}
              className={inputNormal}
            />
          </div>
          <div>
            <label htmlFor="new-task-desc" className="mb-1.5 block text-sm font-semibold text-text-primary">
              {t('admin_task_desc_label', 'Açıklama (isteğe bağlı)')}
            </label>
            <textarea
              id="new-task-desc"
              rows={3}
              maxLength={1000}
              value={newTask.description}
              onChange={(e) => setNewTask((p) => ({ ...p, description: e.target.value }))}
              className={inputNormal}
            />
          </div>
          {create.isError && (
            <Alert message={getErrorMessage(create.error, t('admin_task_create_error', 'Görev oluşturulamadı.'))} />
          )}
        </div>
      </Modal>

      <AdminActionReasonModal
        open={Boolean(closingTask)}
        title={t('admin_task_close_modal_title', 'Görevi kapat')}
        description={closingTask ? `${closingTask.taskNo} - ${closingTask.title}` : ''}
        confirmLabel={t('admin_task_close_confirm', 'Çözüm notuyla kapat')}
        isPending={close.isPending}
        onClose={() => setClosingTask(null)}
        onConfirm={(note) => close.mutate({ id: closingTask.id, resolutionNote: note })}
      />
      <AdminAssignTaskModal task={assigningTask} onClose={() => setAssigningTask(null)} />
    </div>
  );
};

export default AdminTasksPage;
