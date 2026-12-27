import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import PageContainer from '../../common/components/layout/PageContainer.jsx';
import { buttonClasses } from '../../common/components/ui/buttonStyles.js';
import Skeleton from '../../common/components/ui/Skeleton.jsx';
import { ROUTES } from '../../common/constants/routes.js';
import { useAuthState } from '../../auth/AuthContext.jsx';
import AccountHubDirectory from '../components/hub/AccountHubDirectory.jsx';
import AccountHubListings from '../components/hub/AccountHubListings.jsx';
import AccountHubPlanRow from '../components/hub/AccountHubPlanRow.jsx';
import AccountHubTasks from '../components/hub/AccountHubTasks.jsx';
import AccountHubWallet from '../components/hub/AccountHubWallet.jsx';
import { USER_DEFAULTS } from '../userConstants.js';

const initialsOf = (user) =>
  [user.name, user.surname]
    .map((part) => part?.trim()?.[0])
    .filter(Boolean)
    .join('')
    .toLocaleUpperCase('tr') || USER_DEFAULTS.FALLBACK_NAME_INITIAL;

const AccountHubPage = () => {
  const { t } = useTranslation();
  const { user } = useAuthState();

  if (!user) {
    return (
      <PageContainer className="pb-16 pt-8" aria-busy="true">
        <div className="flex items-center gap-5">
          <Skeleton className="h-20 w-20 shrink-0 rounded-full" />
          <Skeleton className="h-9 w-64" />
        </div>
        <Skeleton className="mt-12 h-48 w-full rounded-xl" />
      </PageContainer>
    );
  }

  const firstName = user.name?.split(' ')[0] || t('user', 'Kullanıcı');
  // The backend sends dd/MM/yyyy.
  const memberSince = user.accountCreationDate ? String(user.accountCreationDate).split('/').pop() : null;

  return (
    <div className="bg-background-page">
      <PageContainer className="space-y-14 pb-16 pt-8">
        <header className="flex flex-wrap items-center gap-5">
          <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary-200 text-2xl font-bold text-text-primary">
            {user.profilePicture ? (
              <img src={user.profilePicture} alt="" className="h-full w-full object-cover" />
            ) : (
              <span aria-hidden>{initialsOf(user)}</span>
            )}
          </span>
          <div className="min-w-0 flex-1 basis-56">
            <h1 className="text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">
              {t('hub_greeting', { defaultValue: 'Merhaba {{name}}', name: firstName })}
            </h1>
            {memberSince && (
              <p className="mt-1 text-base text-text-tertiary">
                {t('member_since_year', { defaultValue: '{{year}} yılından beri üye', year: memberSince })}
              </p>
            )}
          </div>
          <Link to={ROUTES.PROFILE} className={buttonClasses('soft', 'lg')}>
            {t('edit_profile', 'Profili düzenle')}
          </Link>
        </header>

        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start lg:gap-16">
          <div className="min-w-0 lg:col-span-7">
            <AccountHubTasks />
          </div>
          <div className="min-w-0 lg:col-span-5">
            <AccountHubWallet />
          </div>
        </div>

        <AccountHubListings userId={user.id} />
        <AccountHubPlanRow userId={user.id} />
        <AccountHubDirectory userId={user.id} />
      </PageContainer>
    </div>
  );
};

export default AccountHubPage;
