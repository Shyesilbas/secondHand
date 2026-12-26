import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Modal } from '../../common/components/ui/index.js';
import { inputNormal } from '../../common/components/forms/inputStyles.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { adminApi } from '../services/adminApi.js';
import { useAdminAccounts, useAdminMutation } from '../hooks/useAdminQueries.js';
import { enumLabel } from '../constants/adminLabels.js';

const POOL = 'pool';

// Moves a task to another active admin or back to the pool; the reason goes to the audit log.
const AdminAssignTaskModal = ({ task, onClose }) => {
  const { t } = useTranslation();
  const { showSuccess } = useNotification();
  const accounts = useAdminAccounts();
  const [target, setTarget] = useState(POOL);
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (task) {
      setTarget(task.assignedAdminId ? String(task.assignedAdminId) : POOL);
      setReason('');
    }
  }, [task]);

  const assign = useAdminMutation(
    () => adminApi.assignTask(task.id, { adminId: target === POOL ? null : Number(target), reason: reason.trim() }),
    {
      onSuccess: () => {
        showSuccess(
          t('admin_task_assigned_title', 'Atama güncellendi'),
          t('admin_task_assigned_desc', 'Görev yeni sahibine geçti.'),
        );
        onClose();
      },
    },
  );

  const active = (accounts.data ?? []).filter((a) => a.status === 'ACTIVE');
  const tooShort = reason.trim().length < 3;

  return (
    <Modal
      isOpen={Boolean(task)}
      onClose={assign.isPending ? () => {} : onClose}
      title={t('admin_task_assign_title', 'Görevi ata')}
      description={task ? task.taskNo : undefined}
      size="sm"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="soft" onClick={onClose} disabled={assign.isPending}>
            {t('cancel', 'Vazgeç')}
          </Button>
          <Button onClick={() => assign.mutate()} disabled={assign.isPending || tooShort}>
            {assign.isPending ? t('saving', 'Kaydediliyor...') : t('admin_task_assign_submit', 'Ata')}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <label htmlFor="assign-target" className="mb-1.5 block text-sm font-semibold text-text-primary">
            {t('admin_task_assign_target', 'Atanacak yönetici')}
          </label>
          <select id="assign-target" value={target} onChange={(e) => setTarget(e.target.value)} className={inputNormal}>
            <option value={POOL}>{t('admin_task_assign_pool', 'Havuza geri bırak')}</option>
            {active.map((a) => (
              <option key={a.id} value={String(a.id)}>
                {`${a.fullName} (${a.adminNo}) - ${enumLabel(t, 'availability', a.availability)}, ${t('admin_task_assign_load', '{{n}} açık görev', { n: (a.assignedOpenTaskCount ?? 0) + (a.activeTaskCount ?? 0) })}`}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="assign-reason" className="mb-1.5 block text-sm font-semibold text-text-primary">
            {t('admin_reason_label_short', 'Gerekçe')}
          </label>
          <textarea
            id="assign-reason"
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className={inputNormal}
            placeholder={t('admin_task_assign_reason_ph', 'Neden yeniden atanıyor? (denetim kaydına yazılır)')}
          />
        </div>
        {assign.isError && (
          <Alert message={getErrorMessage(assign.error, t('admin_task_assign_error', 'Atama yapılamadı.'))} />
        )}
      </div>
    </Modal>
  );
};

export default AdminAssignTaskModal;
