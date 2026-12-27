import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { ROUTES } from '../../common/constants/routes.js';
import { buttonClasses } from '../../common/components/ui/buttonStyles.js';

const ProfileHeader = ({ user }) => {
  const { t } = useTranslation();
  const name = user?.name || '';
  const surname = user?.surname || '';
  const fullName = `${name} ${surname}`.trim();
  const initials = `${name[0] || user?.email?.[0] || 'U'}${surname[0] || ''}`.toUpperCase();

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-4 sm:gap-5">
        <span
          aria-hidden
          className="flex h-16 w-16 shrink-0 select-none items-center justify-center rounded-full bg-secondary-200 text-2xl font-semibold text-text-primary"
        >
          {initials}
        </span>
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">
            {fullName || t('profile_settings', 'Profil Ayarları')}
          </h1>
          {user?.email && <p className="mt-0.5 truncate text-sm text-text-tertiary">{user.email}</p>}
        </div>
      </div>

      {user?.id && (
        <Link
          to={ROUTES.USER_PROFILE(user.id)}
          className={`${buttonClasses('secondary', 'lg')} shrink-0 self-start sm:self-auto`}
        >
          <ExternalLink className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          {t('view_public_profile', 'Herkese açık profilim')}
        </Link>
      )}
    </div>
  );
};

export default ProfileHeader;
