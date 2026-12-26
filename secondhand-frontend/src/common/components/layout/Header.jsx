import { useTranslation } from 'react-i18next';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../auth/AuthContext.jsx';
import { ROUTES } from '../../constants/routes.js';
import { useNotification } from '../../../notification/NotificationContext.jsx';
import UnifiedSearchBar from '../search/UnifiedSearchBar.jsx';
import HeaderAuthActions from './header/HeaderAuthActions.jsx';
import HeaderGuestActions from './header/HeaderGuestActions.jsx';
import HeaderMobileMenu from './header/HeaderMobileMenu.jsx';
import { HEADER_ATTENTION_DOT_CLASS, headerIconTriggerClass } from './header/HeaderIconButton.jsx';
import { useOrderAttention } from './header/useOrderAttention.js';
import LanguageSwitcher from './header/LanguageSwitcher.jsx';
import ThemeToggle from './header/ThemeToggle.jsx';
import CategorySubHeader from './header/CategorySubHeader.jsx';
import { useDropdownManager } from '../../hooks/useDropdownManager.js';
import { useClickOutside } from '../../hooks/useClickOutside.js';
import { useBadgeCounts } from '../../hooks/useBadgeCounts.js';
import { AlertTriangle, Menu, Plus, X } from 'lucide-react';
import BrandMark from './BrandMark.jsx';
import { buttonClasses } from '../ui/Button.jsx';

const Header = () => {
  const { t } = useTranslation();
  const {
    authState: { isAuthenticated, user },
    logout
  } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const notification = useNotification();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdowns = useDropdownManager();
  const listingsMenuOpen = dropdowns.isOpen('listings');
  const paymentsMenuOpen = dropdowns.isOpen('payments');
  const profileMenuOpen = dropdowns.isOpen('profile');
  const inboxMenuOpen = dropdowns.isOpen('inbox');
  const listingsMenuRef = useRef(null);
  const paymentsMenuRef = useRef(null);
  const profileMenuRef = useRef(null);
  const inboxMenuRef = useRef(null);

  useClickOutside(listingsMenuRef, dropdowns.closeAll, listingsMenuOpen);
  useClickOutside(paymentsMenuRef, dropdowns.closeAll, paymentsMenuOpen);
  useClickOutside(profileMenuRef, dropdowns.closeAll, profileMenuOpen);
  useClickOutside(inboxMenuRef, dropdowns.closeAll, inboxMenuOpen);

  useEffect(() => {
    setMobileMenuOpen(false);
    dropdowns.closeAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen && !listingsMenuOpen && !paymentsMenuOpen && !profileMenuOpen && !inboxMenuOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        dropdowns.closeAll();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen, listingsMenuOpen, paymentsMenuOpen, profileMenuOpen, inboxMenuOpen, dropdowns]);

  const { emailCount, chatCount, cartCount, orderCount } = useBadgeCounts({
    enabled: isAuthenticated,
    userId: user?.id
  });

  const attention = useOrderAttention(orderCount);
  const MenuIcon = mobileMenuOpen ? X : Menu;

  const handleLogout = async () => {
    notification.showConfirmation(
      t('sign_out', 'Çıkış Yap'),
      t('sign_out_confirm', 'Hesabınızdan çıkış yapmak istediğinize emin misiniz?'),
      async () => {
        await logout();
        navigate(ROUTES.HOME);
      }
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
          <span>{t('account_unverified_bar', 'Hesabınız henüz doğrulanmadı. Tüm özellikleri aktif kullanabilmek için e-postanızı doğrulayın.')}</span>
          <Link
            to={ROUTES.VERIFY_ACCOUNT}
            className="ml-1 whitespace-nowrap font-semibold underline underline-offset-2 transition-colors duration-150 hover:text-text-primary"
          >
            {t('verify_now', 'Şimdi Doğrula →')}
          </Link>
        </div>
      )}

      {/* Fixed height and one light bottom border so scroll never flickers or shifts content. */}
      <header className="sticky top-0 z-dropdown w-full border-b border-border-light bg-background-primary">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between gap-2 sm:gap-4">
            {/* Brand + Desktop Nav */}
            <div className="flex items-center gap-3">
              <BrandMark />

              <nav
                aria-label={t('primary_navigation', 'Ana gezinme')}
                className="hidden items-center gap-1 lg:flex"
              >
                <Link to={ROUTES.LISTINGS_PREFILTER} className={buttonClasses('ghost', 'sm')}>
                  {t('categories', 'Kategoriler')}
                </Link>
                {isAuthenticated && (
                  <Link to={ROUTES.LISTINGS_PREFILTER_CREATE} className={buttonClasses('primary', 'sm')}>
                    <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                    {t('sell', 'Sat')}
                  </Link>
                )}
              </nav>
            </div>

            {/* Center: Dual Search */}
            <div className="hidden max-w-xl flex-1 items-center justify-center md:flex">
              <UnifiedSearchBar className="w-full" />
            </div>

            {/* Right Actions */}
            <div className="flex items-center gap-1">
              <div className="hidden items-center gap-1 lg:flex">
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
                  paymentsMenuOpen={paymentsMenuOpen}
                  listingsMenuOpen={listingsMenuOpen}
                  profileMenuOpen={profileMenuOpen}
                  inboxMenuOpen={inboxMenuOpen}
                  onTogglePaymentsMenu={() => dropdowns.toggle('payments')}
                  onToggleListingsMenu={() => dropdowns.toggle('listings')}
                  onToggleProfileMenu={() => dropdowns.toggle('profile')}
                  onToggleInboxMenu={() => dropdowns.toggle('inbox')}
                  closeAllDropdowns={dropdowns.closeAll}
                  paymentsMenuRef={paymentsMenuRef}
                  listingsMenuRef={listingsMenuRef}
                  profileMenuRef={profileMenuRef}
                  inboxMenuRef={inboxMenuRef}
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
                {attention.needsAttention && !mobileMenuOpen && <span className={HEADER_ATTENTION_DOT_CLASS} aria-hidden />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Search Row */}
        <div className="border-t border-border-light bg-background-primary md:hidden">
          <div className="mx-auto max-w-7xl px-4 py-2 sm:px-6 lg:px-8">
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