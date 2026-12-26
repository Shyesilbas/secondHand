import { useTranslation } from 'react-i18next';
import HeaderInboxMenu from './HeaderInboxMenu.jsx';
import HeaderIconButton from './HeaderIconButton.jsx';
import HeaderPaymentsMenu from './HeaderPaymentsMenu.jsx';
import HeaderListingsMenu from './HeaderListingsMenu.jsx';
import HeaderProfileMenu from './HeaderProfileMenu.jsx';
import { Heart, ShoppingBag } from 'lucide-react';
import { ROUTES } from '../../../constants/routes.js';

const HeaderAuthActions = ({
  user,
  emailCount,
  chatCount,
  cartCount,
  attention,
  paymentsMenuOpen,
  listingsMenuOpen,
  profileMenuOpen,
  inboxMenuOpen,
  onTogglePaymentsMenu,
  onToggleListingsMenu,
  onToggleProfileMenu,
  onToggleInboxMenu,
  closeAllDropdowns,
  paymentsMenuRef,
  listingsMenuRef,
  profileMenuRef,
  inboxMenuRef,
  onLogout
}) => {
  const { t } = useTranslation();

  return (
    <>
      <div className="flex items-center gap-1">
        <div className="relative" ref={inboxMenuRef}>
          <HeaderInboxMenu
            isOpen={inboxMenuOpen}
            onToggle={onToggleInboxMenu}
            onClose={closeAllDropdowns}
            emailCount={emailCount}
            chatCount={chatCount}
          />
        </div>

        {/* Below `lg` favorites, payments and orders move to HeaderMobileMenu; the row has no room for them. */}
        <div className="hidden lg:block">
          <HeaderIconButton to={ROUTES.FAVORITES} icon={Heart} title={t('favorites', 'Favoriler')} />
        </div>
        <HeaderIconButton to={ROUTES.SHOPPING_CART} icon={ShoppingBag} badge={cartCount} title={t('cart', 'Sepet')} />

        <div className="relative hidden lg:block" ref={paymentsMenuRef}>
          <HeaderPaymentsMenu
            isOpen={paymentsMenuOpen}
            onToggle={onTogglePaymentsMenu}
            onClose={closeAllDropdowns}
          />
        </div>

        <div className="relative hidden lg:block" ref={listingsMenuRef}>
          <HeaderListingsMenu
            isOpen={listingsMenuOpen}
            attention={attention}
            onToggle={onToggleListingsMenu}
            onClose={closeAllDropdowns}
          />
        </div>
      </div>

      <div className="mx-1.5 hidden h-5 w-px bg-border-light lg:block" aria-hidden />

      <div className="relative" ref={profileMenuRef}>
        <HeaderProfileMenu
          user={user}
          isOpen={profileMenuOpen}
          onToggle={onToggleProfileMenu}
          onClose={closeAllDropdowns}
          onLogout={onLogout}
        />
      </div>
    </>
  );
};

export default HeaderAuthActions;
