import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../auth/AuthContext.jsx';
import { ROUTES } from '../../constants/routes.js';
import { useNotification } from '../../../notification/NotificationContext.jsx';
import UnifiedSearchBar from '../search/UnifiedSearchBar.jsx';
import HeaderAuthActions from './header/HeaderAuthActions.jsx';
import HeaderGuestActions from './header/HeaderGuestActions.jsx';
import HeaderMobileMenu from './header/HeaderMobileMenu.jsx';
import { HEADER_ATTENTION_DOT_CLASS, headerIconTriggerClass } from './header/HeaderIconButton.jsx';
import { useHeaderMenus } from './header/useHeaderMenus.js';
import { useOrderAttention } from './header/useOrderAttention.js';
import LanguageSwitcher from './header/LanguageSwitcher.jsx';
import ThemeToggle from './header/ThemeToggle.jsx';
import CategorySubHeader from './header/CategorySubHeader.jsx';
import { hasCategoryBar } from './header/headerMenuConfig.js';
import { useEscapeKey } from '../../hooks/useEscapeKey.js';
import { useBadgeCounts } from '../../hooks/useBadgeCounts.js';
import { AlertTriangle, Menu, Plus, X } from 'lucide-react';
import BrandMark from './BrandMark.jsx';
import { buttonClasses } from '../ui/Button.jsx';

const Header = () => {
  const { t } = useTranslation();
  const {
    authState: { isAuthenticated, user },
    logout,
  } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const notification = useNotification();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menus = useHeaderMenus();
  const { closeAll: closeMenus } = menus;

  useEffect(() => {
    setMobileMenuOpen(false);
    closeMenus();
  }, [pathname, closeMenus]);

  useEscapeKey(() => setMobileMenuOpen(false), mobileMenuOpen);

  const { emailCount, chatCount, cartCount, orderCount } = useBadgeCounts({
    enabled: isAuthenticated,
    userId: user?.id,
  });

  const attention = useOrderAttention(orderCount);
  const MenuIcon = mobileMenuOpen ? X : Menu;
  const categoryBar = hasCategoryBar(pathname);

  const handleLogout = async () => {
    notification.showConfirmation(
      t('sign_out', 'Çıkış Yap'),
      t('sign_out_confirm', 'Hesabınızdan çıkış yapmak istediğinize emin misiniz?'),
      async () => {
        await logout();
        navigate(ROUTES.HOME);
      },
      { confirmLabel: t('sign_out', 'Çıkış Yap') },
    );
  };

  return (
    <>
      {isAuthenticated && user && user.accountVerified === false && (
        <div
          role="status"
          className="flex items-center justify-center gap-2 border-b border-status-warning-border bg-status-warning-bg px-4 py-1.5 text-center text-xs font-medium text-status-warning-text"
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-status-warning-icon" strokeWidth={1.5} aria-hidden />
          <span>
            {t(
              'account_unverified_bar',
              'Hesabınız henüz doğrulanmadı. Tüm özellikleri aktif kullanabilmek için e-postanızı doğrulayın.',
            )}
          </span>
          <Link
            to={ROUTES.VERIFY_ACCOUNT}
            className="ml-1 whitespace-nowrap font-semibold underline underline-offset-2 transition-colors duration-150 hover:text-text-primary"
          >
            {t('verify_now', 'Şimdi Doğrula →')}
          </Link>
        </div>
      )}

      {/* Fixed height so scroll never shifts content. From `lg` up the category bar below draws the bottom line itself. */}
      <header
        className={`sticky top-0 z-dropdown w-full border-b border-border-light bg-background-page ${categoryBar ? 'lg:border-transparent' : ''}`}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center gap-2 sm:gap-4">
            {/* Brand + Desktop Nav */}
            <div className="flex items-center gap-3">
              <BrandMark />

              {/* The category bar already lists the categories where it shows. */}
              {!categoryBar && (
                <nav aria-label={t('primary_navigation', 'Ana gezinme')} className="hidden lg:block">
                  <Link to={ROUTES.LISTINGS_PREFILTER} className={buttonClasses('ghost', 'sm')}>
                    {t('categories', 'Kategoriler')}
                  </Link>
                </nav>
              )}
            </div>

            {/* Sell and search, right after the brand */}
            <div className="hidden min-w-0 flex-1 items-center gap-2 md:flex">
              {isAuthenticated && (
                <Link to={ROUTES.LISTINGS_PREFILTER_CREATE} className={`${buttonClasses('primary')} shrink-0`}>
                  <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                  {t('sell', 'Sat')}
                </Link>
              )}
              <UnifiedSearchBar className="min-w-0 max-w-md flex-1" />
            </div>

            {/* Right Actions */}
            <div className="ml-auto flex items-center gap-1 lg:gap-2 xl:gap-3">
              {/* Signed-in users have more icons, so between `lg` and `xl` these two stay in their profile menu. */}
              <div className={`hidden items-center gap-2 xl:flex xl:gap-3 ${isAuthenticated ? '' : 'lg:flex'}`}>
                <ThemeToggle />
                <LanguageSwitcher />
              </div>
              {isAuthenticated ? (
                <HeaderAuthActions
                  user={user}
                  emailCount={emailCount}
                  chatCount={chatCount}
                  cartCount={cartCount}
                  attention={attention}
                  menus={menus}
                  onLogout={handleLogout}
                />
              ) : (
                <HeaderGuestActions />
              )}
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-expanded={mobileMenuOpen}
                aria-label={mobileMenuOpen ? t('close_menu', 'Menüyü kapat') : t('open_menu', 'Menüyü aç')}
                className={`lg:hidden ${headerIconTriggerClass(mobileMenuOpen)}`}
              >
                <MenuIcon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
                {attention.total > 0 && !mobileMenuOpen && <span className={HEADER_ATTENTION_DOT_CLASS} aria-hidden />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Search Row */}
        <div className="bg-background-page md:hidden">
          <div className="mx-auto max-w-7xl px-4 pb-3 sm:px-6 lg:px-8">
            <UnifiedSearchBar className="w-full" />
          </div>
        </div>

        {mobileMenuOpen && (
          <HeaderMobileMenu
            isAuthenticated={isAuthenticated}
            statuses={attention.statuses}
            onClose={() => setMobileMenuOpen(false)}
          />
        )}
      </header>

      <CategorySubHeader />
    </>
  );
};

export default Header;
