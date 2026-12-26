import { useTranslation } from 'react-i18next';
import { Heart, Inbox, Package, ShoppingBag } from 'lucide-react';
import { useInAppNotificationsContext } from '../../../../notification/InAppNotificationContext.jsx';
import { ROUTES } from '../../../constants/routes.js';
import HeaderIconButton from './HeaderIconButton.jsx';
import HeaderIconMenu from './HeaderIconMenu.jsx';
import HeaderMenuGroup from './HeaderMenuGroup.jsx';
import HeaderProfileMenu from './HeaderProfileMenu.jsx';
import { BUYING_ITEMS, COMMUNITY_ITEMS, INBOX_ITEMS, SAVED_ITEMS, SELLING_ITEMS } from './headerMenuConfig.js';

const HeaderAuthActions = ({ user, emailCount, chatCount, cartCount, attention, menus, onLogout }) => {
  const { t } = useTranslation();
  const { unreadCount } = useInAppNotificationsContext();
  const inboxStatuses = {
    mail: { count: Number(emailCount) || 0 },
    notifications: { count: Number(unreadCount) || 0 },
    chat: { count: Number(chatCount) || 0 },
  };
  const inboxTotal = Object.values(inboxStatuses).reduce((sum, { count }) => sum + count, 0);

  return (
    <div className="flex items-center gap-1 lg:gap-2 xl:gap-3" ref={menus.containerRef}>
      {/* Below `lg` these two move to HeaderMobileMenu; the row has no room for them. */}
      <div className="hidden items-center gap-2 lg:flex xl:gap-3">
        <HeaderIconMenu name="saved" menus={menus} icon={Heart} title={t('favorites', 'Favoriler')} width="w-52">
          <HeaderMenuGroup items={SAVED_ITEMS} onClose={menus.closeAll} />
        </HeaderIconMenu>
        <HeaderIconMenu
          name="trade"
          menus={menus}
          icon={Package}
          title={t('header_trade', 'Alış ve satış')}
          badge={attention.total}
          badgeLabel={attention.label}
          width="w-[28rem]"
        >
          <div className="grid grid-cols-2 gap-x-2">
            <HeaderMenuGroup
              titleKey="nav_buying"
              items={BUYING_ITEMS}
              statuses={attention.statuses}
              onClose={menus.closeAll}
            />
            <HeaderMenuGroup
              titleKey="nav_selling"
              items={SELLING_ITEMS}
              statuses={attention.statuses}
              onClose={menus.closeAll}
            />
          </div>
        </HeaderIconMenu>
      </div>
      <HeaderIconMenu
        name="inbox"
        menus={menus}
        icon={Inbox}
        title={t('inbox', 'Gelen Kutusu')}
        badge={inboxTotal}
        width="w-60"
      >
        <HeaderMenuGroup items={INBOX_ITEMS} statuses={inboxStatuses} onClose={menus.closeAll} />
        <hr className="mx-3 my-1.5 border-0 border-t border-border-light" />
        <HeaderMenuGroup items={COMMUNITY_ITEMS} onClose={menus.closeAll} />
      </HeaderIconMenu>
      <HeaderIconButton to={ROUTES.SHOPPING_CART} icon={ShoppingBag} badge={cartCount} title={t('cart', 'Sepet')} />
      <HeaderProfileMenu user={user} menus={menus} onLogout={onLogout} />
    </div>
  );
};

export default HeaderAuthActions;
