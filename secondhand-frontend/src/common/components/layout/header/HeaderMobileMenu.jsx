import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Globe, Heart, Moon, Plus, Sun } from 'lucide-react';
import { ROUTES } from '../../../constants/routes.js';
import { useColorScheme } from '../../../hooks/useColorScheme.js';
import { buttonClasses } from '../../ui/Button.jsx';
import HeaderMenuItem from './HeaderMenuItem.jsx';
import ListingsMenuItems from './ListingsMenuItems.jsx';
import { getPaymentsMenuItems } from './headerMenuConfig.js';

const LANGUAGES = [['tr', 'TR'], ['en', 'EN']];
const divider = <hr className="my-2 border-0 border-t border-border-light" />;

/** Below `lg`: everything the icon row has no room for. From `lg` up the header shows these itself. */
const HeaderMobileMenu = ({ isAuthenticated, statuses, onClose }) => {
  const { t, i18n } = useTranslation();
  const { isDark, toggleColorScheme } = useColorScheme();
  const ThemeIcon = isDark ? Sun : Moon;
  const language = i18n.language || 'tr';

  return (
    <nav
      aria-label={t('primary_navigation', 'Ana gezinme')}
      className="max-h-[calc(100dvh-8rem)] overflow-y-auto overscroll-contain border-t border-border-light bg-background-primary lg:hidden"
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
          <div className="mt-3">
            <ListingsMenuItems statuses={statuses} onClose={onClose} />
            <HeaderMenuItem to={ROUTES.FAVORITES} onClick={onClose} icon={Heart} labelKey="favorites" />
            {getPaymentsMenuItems().map((item) => (
              <HeaderMenuItem key={item.to} to={item.to} onClick={onClose} icon={item.icon} labelKey={item.labelKey} />
            ))}
          </div>
        )}
        {divider}
        <button
          type="button"
          onClick={toggleColorScheme}
          className="flex min-h-10 w-full items-center gap-2.5 rounded px-3 py-2 text-left text-sm font-medium text-text-primary transition-colors duration-150 hover:bg-background-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          <ThemeIcon className="h-4 w-4 shrink-0 text-text-tertiary" strokeWidth={1.5} aria-hidden />
          {isDark ? t('switch_to_light_mode', 'Açık temaya geç') : t('switch_to_dark_mode', 'Koyu temaya geç')}
        </button>
        <div className="flex min-h-10 items-center gap-2.5 px-3">
          <Globe className="h-4 w-4 shrink-0 text-text-tertiary" strokeWidth={1.5} aria-hidden />
          <span className="flex-1 text-sm font-medium text-text-primary">{t('nav.language', 'Dil')}</span>
          <div className="flex gap-1" role="group" aria-label={t('nav.language', 'Dil')}>
            {LANGUAGES.map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => i18n.changeLanguage(code)}
                aria-pressed={language.startsWith(code)}
                className={`h-10 min-w-11 rounded px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus ${
                  language.startsWith(code)
                    ? 'bg-accent-teal-50 text-accent-teal-800'
                    : 'text-text-secondary hover:bg-background-secondary hover:text-text-primary'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default HeaderMobileMenu;
