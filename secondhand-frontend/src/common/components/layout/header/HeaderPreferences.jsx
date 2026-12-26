import { useTranslation } from 'react-i18next';
import { Globe, Moon, Sun } from 'lucide-react';
import { useColorScheme } from '../../../hooks/useColorScheme.js';

const LANGUAGES = [
  ['tr', 'TR'],
  ['en', 'EN'],
];

/** Theme and language rows, shared by the profile menu and the mobile menu. */
const HeaderPreferences = () => {
  const { t, i18n } = useTranslation();
  const { isDark, toggleColorScheme } = useColorScheme();
  const ThemeIcon = isDark ? Sun : Moon;
  const language = i18n.language || 'tr';

  return (
    <>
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
    </>
  );
};

export default HeaderPreferences;
