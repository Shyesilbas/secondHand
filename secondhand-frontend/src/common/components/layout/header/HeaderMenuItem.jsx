import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

/** One link of a header menu. `countLabel` says what the count means to screen readers. */
const HeaderMenuItem = ({ to, onClick, icon: Icon, labelKey, count = 0, countLabel }) => {
  const { t } = useTranslation();

  return (
    <Link
      to={to}
      onClick={onClick}
      className="flex min-h-10 items-center gap-3 rounded px-3 py-2 text-sm transition-colors duration-150 hover:bg-background-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
    >
      <Icon className="h-5 w-5 shrink-0 text-text-tertiary" strokeWidth={1.5} aria-hidden />
      <span className="min-w-0 flex-1 truncate font-medium text-text-primary">{t(labelKey)}</span>
      {count > 0 && (
        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-medium tabular-nums text-text-inverse">
          <span aria-hidden={Boolean(countLabel)}>{count > 99 ? '99+' : count}</span>
          {countLabel && <span className="sr-only">{countLabel}</span>}
        </span>
      )}
    </Link>
  );
};

export default HeaderMenuItem;
