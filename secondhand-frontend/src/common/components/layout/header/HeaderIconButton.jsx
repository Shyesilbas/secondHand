import { Link, useLocation } from 'react-router-dom';

// Shared trigger sizing for every utility icon button in the header so hit boxes, icons and focus rings match.
// eslint-disable-next-line react-refresh/only-export-components
export const headerIconTriggerClass = (active = false) =>
  `relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus ${active
    ? 'bg-background-tertiary text-text-primary'
    : 'text-text-primary hover:bg-background-tertiary'
  }`;

// Counter badge for header icons (orders, inbox, cart). Starts at the icon's right edge and grows outward, so it never hides the icon.
export const HEADER_COUNT_BADGE_CLASS =
  'absolute -top-0.5 left-5 flex h-4 min-w-4 items-center justify-center rounded-full border border-background-page bg-primary px-1 text-xs font-medium leading-none tabular-nums text-text-inverse';

// Red dot for an icon whose menu holds something waiting for the user.
export const HEADER_ATTENTION_DOT_CLASS =
  'absolute right-1.5 top-1.5 h-2 w-2 rounded-full border border-background-primary bg-status-error';

// `badgeLabel` says what the count means to screen readers.
const HeaderIconButton = ({ to, icon: Icon, badge = 0, badgeLabel, onClick, title }) => {
  const { pathname } = useLocation();
  const isActive = pathname === to;

  return (
    <Link
      to={to}
      onClick={onClick}
      aria-label={[title, badge > 0 && badgeLabel].filter(Boolean).join(', ')}
      title={title}
      aria-current={isActive ? 'page' : undefined}
      className={headerIconTriggerClass(isActive)}
    >
      <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
      {badge > 0 && (
        <span className={HEADER_COUNT_BADGE_CLASS}>
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </Link>
  );
};

export default HeaderIconButton;
