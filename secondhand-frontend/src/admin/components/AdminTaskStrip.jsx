import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Clock, UserCheck, UserPlus } from 'lucide-react';
import { Button } from '../../common/components/ui/index.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { useAdminAuth } from '../context/AdminAuthContext.jsx';
import { adminApi } from '../services/adminApi.js';
import { useAdminMutation } from '../hooks/useAdminQueries.js';
import { remainingSla } from '../utils/adminFormat.js';
import AdminStatusDot from './AdminStatusDot.jsx';
import AdminAssignTaskModal from './AdminAssignTaskModal.jsx';

/**
 * The queue task behind a record (complaint, appeal, help request): who holds it, the SLA, and the
 * claim / reassign actions. Decisions are taken on the record itself, which closes this task.
 */
const AdminTaskStrip = ({ task, label }) => {
  const { t } = useTranslation();
  const { admin } = useAdminAuth();
  const { showSuccess, showError } = useNotification();
  const [assignOpen, setAssignOpen] = useState(false);

  const claim = useAdminMutation(() => adminApi.claimTask(task.id), {
    onSuccess: () =>
      showSuccess(
        t('admin_task_claimed_title', 'Görev üstlenildi'),
        t('admin_task_claimed', 'Kayıt artık sizin üzerinizde.'),
      ),
    onError: (err) =>
      showError(
        t('admin_task_claim_error_title', 'Üstlenilemedi'),
        getErrorMessage(err, t('admin_task_claim_error', 'Görev üstlenilemedi.')),
      ),
  });

  if (!task) {
    return <p className="text-sm text-text-tertiary">{t('admin_task_strip_none', 'Bu kayıt için açık görev yok.')}</p>;
  }

  const live = task.status === 'OPEN' || task.status === 'IN_PROGRESS';
  const mine = task.assignedAdminId && task.assignedAdminId === admin?.id;
  const canClaim = task.status === 'OPEN' && (!task.assignedAdminId || mine);
  const sla = remainingSla(t, task.dueAt, task.status);

  return (
    <div className="flex flex-col gap-3 rounded bg-background-secondary px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="font-medium tabular-nums text-text-primary">{label || task.taskNo}</span>
        <AdminStatusDot group="taskStatus" value={task.status} />
        <span className="text-text-secondary">
          {task.assignedAdminName
            ? mine
              ? t('admin_task_assigned_me', 'Size atandı')
              : t('admin_task_assigned_to', '{{name}} üzerinde', { name: task.assignedAdminName })
            : t('admin_task_in_pool', 'Havuzda, atama bekliyor')}
        </span>
        {sla && (
          <span
            className={`inline-flex items-center gap-1 tabular-nums ${sla.overdue ? 'text-status-error-text' : 'text-status-warning-text'}`}
          >
            <Clock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden />
            {sla.text}
          </span>
        )}
      </div>
      {live && (
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setAssignOpen(true)}>
            <UserPlus className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            {t('admin_task_reassign', 'Yeniden ata')}
          </Button>
          {canClaim && (
            <Button variant="secondary" size="sm" disabled={claim.isPending} onClick={() => claim.mutate()}>
              <UserCheck className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              {claim.isPending ? t('admin_task_claiming', 'Üstleniliyor...') : t('admin_task_claim', 'Üstlen')}
            </Button>
          )}
        </div>
      )}
      <AdminAssignTaskModal task={assignOpen ? task : null} onClose={() => setAssignOpen(false)} />
    </div>
  );
};

export default AdminTaskStrip;
