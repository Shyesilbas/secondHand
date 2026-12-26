import PageContainer from '@/common/components/layout/PageContainer';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { usePhoneUpdate } from '../hooks/usePhoneUpdate.js';
import ProfileHeader from '../components/ProfileHeader.jsx';
import ProfilePersonalInfo from '../components/ProfilePersonalInfo.jsx';
import ProfileAccountStatus from '../components/ProfileAccountStatus.jsx';
import AddressList from '../components/AddressList.jsx';
import BlockedUsersList from '../components/BlockedUsersList.jsx';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { ROUTES } from '../../common/constants/routes.js';

// Unknown values, including the retired `actions` tab, fall back to the personal tab.
const VALID_TABS = new Set(['personal', 'addresses', 'security', 'blocked']);

const ProfilePage = () => {
  const { t } = useTranslation();
  const { user } = useAuthState();
  const { updatePhone, isUpdating: isUpdatingPhone } = usePhoneUpdate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const tabParam = searchParams.get('tab');
  const activeTab = VALID_TABS.has(tabParam) ? tabParam : 'personal';

  const refreshAddresses = () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.addresses.all });

  const sections = [
    {
      key: 'personal',
      label: t('personal_info', 'Kişisel bilgiler'),
    },
    {
      key: 'addresses',
      label: t('addresses', 'Adresler'),
    },
    {
      key: 'security',
      label: t('account_and_security', 'Hesap ve güvenlik'),
    },
    {
      key: 'blocked',
      label: t('blocked_users', 'Engellediklerin'),
    },
  ];

  return (
    <PageContainer className="max-w-5xl py-8 sm:py-10">
      <ProfileHeader user={user} />

      <div className="mt-8 flex flex-col gap-8 lg:mt-10 lg:flex-row lg:items-start lg:gap-16">
        <nav
          aria-label={t('profile_sections', 'Profil bölümleri')}
          className="-mx-4 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:px-0 lg:w-52 lg:shrink-0 lg:overflow-visible"
        >
          <ul className="flex w-max gap-1 lg:w-full lg:flex-col">
            {sections.map(({ key, label }) => (
              <li key={key}>
                <Link
                  to={key === 'personal' ? ROUTES.PROFILE : `${ROUTES.PROFILE}?tab=${key}`}
                  replace
                  aria-current={key === activeTab ? 'page' : undefined}
                  onClick={key === 'addresses' ? refreshAddresses : undefined}
                  className={`flex min-h-11 items-center whitespace-nowrap rounded-md px-4 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus ${
                    key === activeTab
                      ? 'bg-background-tertiary font-semibold text-text-primary'
                      : 'font-medium text-text-secondary hover:bg-background-secondary hover:text-text-primary'
                  }`}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <section aria-labelledby="profile-section-title" className="min-w-0 flex-1">
          <h2 id="profile-section-title" className="mb-2 text-xl font-semibold tracking-tight text-text-primary">
            {sections.find(({ key }) => key === activeTab).label}
          </h2>
          {activeTab === 'personal' && (
            <ProfilePersonalInfo user={user} onPhoneUpdate={updatePhone} isUpdatingPhone={isUpdatingPhone} />
          )}
          {activeTab === 'addresses' && <AddressList isActive />}
          {activeTab === 'security' && <ProfileAccountStatus user={user} />}
          {activeTab === 'blocked' && <BlockedUsersList isActive />}
        </section>
      </div>
    </PageContainer>
  );
};

export default ProfilePage;
