import { useTranslation } from 'react-i18next';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { adminApi } from '../services/adminApi.js';
import { useAdminMutation } from '../hooks/useAdminQueries.js';
import { useAdminAuth } from '../context/AdminAuthContext.jsx';
import { LABELS, enumLabel } from '../constants/adminLabels.js';

const TONE_DOT = { success: 'bg-status-success', warning: 'bg-status-warning', muted: 'bg-text-tertiary' };

const HINTS = {
  AVAILABLE: ['admin_availability_hint_available', 'Yeni şikayet ve talepler size atanır.'],
  ON_TASK: ['admin_availability_hint_on_task', 'Mevcut işleriniz sizde kalır, yeni atama yapılmaz.'],
  AWAY: ['admin_availability_hint_away', 'Üstlenmediğiniz görevler diğer yöneticilere dağıtılır.'],
};

/** The admin's own routing state. Only AVAILABLE admins receive new complaints and help requests. */
const AdminAvailabilitySwitch = () => {
  const { t } = useTranslation();
  const { admin } = useAdminAuth();
  const { showError } = useNotification();
  const change = useAdminMutation((availability) => adminApi.updateMyAvailability(availability), {
    onError: (err) =>
      showError(
        t('admin_availability_error_title', 'Durum değişmedi'),
        getErrorMessage(err, t('admin_availability_error', 'Durum güncellenemedi.')),
      ),
  });

  if (!admin) return null;
  const current = admin.availability || 'AWAY';
  const [hintKey, hintDefault] = HINTS[current];

  return (
    <div className="space-y-1.5">
      <div
        role="radiogroup"
        aria-label={t('admin_availability_label', 'Çalışma durumu')}
        className="grid grid-cols-3 gap-1 rounded bg-background-secondary p-1"
      >
        {Object.keys(LABELS.availability).map((value) => {
          const selected = value === current;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={change.isPending}
              onClick={() => !selected && change.mutate(value)}
              className={`inline-flex items-center justify-center gap-1.5 rounded-sm px-1.5 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus disabled:opacity-50 ${
                selected
                  ? 'bg-background-primary text-text-primary shadow-sm'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${TONE_DOT[LABELS.availability[value][1]]}`} aria-hidden />
              {enumLabel(t, 'availability', value)}
            </button>
          );
        })}
      </div>
      <p className="px-0.5 text-xs text-text-tertiary">{t(hintKey, hintDefault)}</p>
    </div>
  );
};

export default AdminAvailabilitySwitch;
