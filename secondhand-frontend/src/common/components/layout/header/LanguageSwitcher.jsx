import { useTranslation } from 'react-i18next';
import { Globe, Check } from 'lucide-react';
import { Menu, MenuItem } from '../../ui/Menu.jsx';
import { headerIconTriggerClass } from './HeaderIconButton.jsx';

const LanguageSwitcher = () => {
  const { t, i18n } = useTranslation();
  const current = i18n.language?.startsWith('en') ? 'en' : 'tr';
  const languages = [
    ['tr', t('t_rk_e_tr', 'Türkçe (TR)')],
    ['en', t('english_en', 'English (EN)')],
  ];

  return (
    <Menu
      className="min-w-36"
      trigger={
        <button
          type="button"
          className={headerIconTriggerClass(false)}
          aria-label={t('nav.language', 'Dil')}
          title={t('nav.language', 'Dil')}
        >
          <Globe className="h-5 w-5" strokeWidth={1.5} aria-hidden />
        </button>
      }
    >
      {languages.map(([code, label]) => (
        <MenuItem
          key={code}
          onSelect={() => i18n.changeLanguage(code)}
          trailing={current === code && <Check className="h-4 w-4 text-accent-teal" strokeWidth={2} aria-hidden />}
        >
          {label}
        </MenuItem>
      ))}
    </Menu>
  );
};

export default LanguageSwitcher;
