import { useTranslation } from 'react-i18next';
import { fmtDateTime } from '../utils/adminFormat.js';
import AdminSection from './AdminSection.jsx';
import AdminStatusDot from './AdminStatusDot.jsx';
import { AdminUserLink } from './AdminEntityLink.jsx';

// A party of a complaint or request: standing at a glance, with a link to the full user page.
const AdminUserRefCard = ({ title, user }) => {
  const { t } = useTranslation();
  if (!user) return null;
  return (
    <AdminSection title={title}>
      <div className="space-y-2 text-sm">
        <AdminUserLink
          id={user.id}
          label={user.fullName && user.fullName !== '-' ? user.fullName : user.email}
          className="font-medium"
        />
        <p className="break-all text-text-tertiary">{user.email}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
          <AdminStatusDot group="accountStatus" value={user.accountStatus} />
          <span className="tabular-nums text-text-tertiary">
            {t('admin_user_warnings', '{{n}} uyarı', { n: user.warningCount ?? 0 })}
          </span>
          {user.restricted && (
            <AdminStatusDot
              tone="error"
              label={t('admin_user_restricted_until', '{{date}} tarihine kadar kısıtlı', {
                date: fmtDateTime(user.bannedUntil),
              })}
            />
          )}
        </div>
      </div>
    </AdminSection>
  );
};

export default AdminUserRefCard;
