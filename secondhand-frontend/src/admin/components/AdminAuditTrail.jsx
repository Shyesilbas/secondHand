import { useTranslation } from 'react-i18next';
import { fmtDateTime } from '../utils/adminFormat.js';
import { auditActionLabel } from '../utils/adminAuditActions.js';
import AdminSection from './AdminSection.jsx';

// What admins already did on this record, newest first, from the audit log.
const AdminAuditTrail = ({ entries, title }) => {
  const { t } = useTranslation();
  return (
    <AdminSection title={title || t('admin_audit_trail', 'Yönetici işlemleri')} padding="none">
      {entries?.length ? (
        <ul className="divide-y divide-border-light">
          {entries.map((e) => {
            return (
              <li key={e.id} className="px-5 py-3 text-sm">
                <p className="font-medium text-text-primary">{auditActionLabel(t, e.action)}</p>
                {e.reason && <p className="mt-0.5 whitespace-pre-wrap text-text-secondary">{e.reason}</p>}
                <p className="mt-0.5 text-text-tertiary">
                  {e.adminEmail} · <span className="tabular-nums">{fmtDateTime(e.createdAt)}</span>
                </p>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-5 py-4 text-sm text-text-tertiary">
          {t('admin_audit_trail_empty', 'Henüz yönetici işlemi yok.')}
        </p>
      )}
    </AdminSection>
  );
};

export default AdminAuditTrail;
