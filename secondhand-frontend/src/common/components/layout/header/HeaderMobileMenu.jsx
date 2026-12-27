import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { ROUTES } from '../../../constants/routes.js';
import { buttonClasses } from '../../ui/buttonStyles.js';
import HeaderMenuGroup from './HeaderMenuGroup.jsx';
import HeaderPreferences from './HeaderPreferences.jsx';
import { BUYING_ITEMS, SAVED_ITEMS, SELLING_ITEMS } from './headerMenuConfig.js';

const divider = <hr className="my-2 border-0 border-t border-border-light" />;

/** Below `lg`: everything the icon row has no room for. From `lg` up the header shows these itself. */
const HeaderMobileMenu = ({ isAuthenticated, statuses, onClose }) => {
  const { t } = useTranslation();

  return (
    <nav
      aria-label={t('primary_navigation', 'Ana gezinme')}
      className="max-h-[calc(100dvh-8rem)] overflow-y-auto overscroll-contain border-t border-border-light bg-background-page lg:hidden"
    >
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2">
          <Link to={ROUTES.LISTINGS_PREFILTER} onClick={onClose} className={`${buttonClasses('secondary')} flex-1`}>
            {t('categories', 'Kategoriler')}
          </Link>
          {isAuthenticated ? (
            <Link to={ROUTES.LISTINGS_PREFILTER_CREATE} onClick={onClose} className={`${buttonClasses()} flex-1`}>
              <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              {t('sell', 'Sat')}
            </Link>
          ) : (
            <Link to={ROUTES.REGISTER} onClick={onClose} className={`${buttonClasses()} flex-1`}>
              {t('common.register', 'Kayıt Ol')}
            </Link>
          )}
        </div>

        {isAuthenticated && (
          <div className="mt-3 grid gap-x-4 gap-y-3 sm:grid-cols-2">
            <HeaderMenuGroup
              titleKey="nav_buying"
              items={[...BUYING_ITEMS, ...SAVED_ITEMS]}
              statuses={statuses}
              onClose={onClose}
            />
            <HeaderMenuGroup titleKey="nav_selling" items={SELLING_ITEMS} statuses={statuses} onClose={onClose} />
          </div>
        )}
        {divider}
        <HeaderPreferences />
      </div>
    </nav>
  );
};

export default HeaderMobileMenu;
