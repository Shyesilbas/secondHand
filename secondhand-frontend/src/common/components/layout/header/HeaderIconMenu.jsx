import HeaderDropdownPanel from './HeaderDropdownPanel.jsx';
import { HEADER_COUNT_BADGE_CLASS, headerIconTriggerClass } from './HeaderIconButton.jsx';

/** Header icon that opens the pages belonging to it. `menus` comes from `useHeaderMenus`. */
const HeaderIconMenu = ({ name, menus, icon: Icon, title, badge = 0, badgeLabel, width, children }) => {
  const isOpen = menus.open === name;

  return (
    <div className="relative" {...menus.hoverProps(name)}>
      <button
        type="button"
        onClick={() => menus.toggle(name)}
        aria-label={[title, badge > 0 && badgeLabel].filter(Boolean).join(', ')}
        aria-expanded={isOpen}
        className={headerIconTriggerClass(isOpen)}
      >
        <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
        {badge > 0 && <span className={HEADER_COUNT_BADGE_CLASS}>{badge > 99 ? '99+' : badge}</span>}
      </button>
      {isOpen && (
        <HeaderDropdownPanel width={width}>
          <nav aria-label={title}>{children}</nav>
        </HeaderDropdownPanel>
      )}
    </div>
  );
};

export default HeaderIconMenu;
