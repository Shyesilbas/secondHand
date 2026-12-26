import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { getAccountHubNavGroups } from '../../utils/accountHubSections.js';

/** Every account page in named columns, always open. */
const AccountHubDirectory = ({ userId }) => {
  const { t } = useTranslation();
  const groups = useMemo(() => getAccountHubNavGroups(userId), [userId]);

  return (
    <nav aria-label={t('account_navigation', 'Hesap menüsü')}>
      <h2 className="text-xl font-semibold tracking-tight text-text-primary">
        {t('hub_directory_title', 'Hesabındaki her şey')}
      </h2>
      <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3 lg:grid-cols-5">
        {groups.map((group) => (
          <div key={group.id} className="min-w-0">
            <h3 className="mb-1 text-base font-bold text-text-primary">{t(group.labelKey)}</h3>
            <ul>
              {group.items.map((item) => (
                <li key={item.route}>
                  <Link
                    to={item.route}
                    className="flex min-h-10 items-center rounded-sm text-base text-text-secondary hover:text-text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
                  >
                    {t(item.nameKey)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
};

export default AccountHubDirectory;
