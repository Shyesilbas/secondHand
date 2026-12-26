import { useCallback, useEffect, useRef, useState } from 'react';
import { useEscapeKey } from '../../common/hooks/useEscapeKey.js';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle2,
  ClipboardList,
  FileSearch,
  LifeBuoy,
  LogOut,
  Megaphone,
  Menu,
  Package,
  RefreshCw,
  ShieldAlert,
  ShieldBan,
  ShoppingBag,
  Tag,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { ROUTES } from '../../common/constants/routes.js';
import { useAdminAuth } from '../context/AdminAuthContext.jsx';
import LazyOutlet from '../../common/routes/LazyOutlet.jsx';
import BrandMark from '../../common/components/layout/BrandMark.jsx';
import AdminAvailabilitySwitch from './AdminAvailabilitySwitch.jsx';
import { useAdminNavCounts } from '../hooks/useAdminQueries.js';

const NAV_GROUPS = [
  {
    titleKey: 'admin_nav_overview',
    titleDefault: 'Genel',
    items: [
      {
        to: ROUTES.ADMIN_TASKS,
        end: false,
        labelKey: 'admin_nav_tasks',
        labelDefault: 'Görevler',
        icon: ClipboardList,
      },
      {
        to: ROUTES.ADMIN_CLOSED_TASKS,
        end: false,
        labelKey: 'admin_nav_closed_tasks',
        labelDefault: 'Kapattığım görevler',
        icon: CheckCircle2,
      },
    ],
  },
  {
    titleKey: 'admin_nav_management',
    titleDefault: 'Yönetim ve moderasyon',
    items: [
      {
        to: ROUTES.ADMIN_USERS,
        end: false,
        labelKey: 'admin_nav_users',
        labelDefault: 'Kullanıcılar',
        icon: Users,
      },
      {
        to: ROUTES.ADMIN_LISTINGS,
        end: false,
        labelKey: 'admin_nav_listings',
        labelDefault: 'İlanlar',
        icon: Package,
      },
      {
        to: ROUTES.ADMIN_MODERATION,
        end: false,
        labelKey: 'admin_nav_moderation',
        labelDefault: 'Şikayet ve itirazlar',
        icon: ShieldAlert,
      },
      {
        to: ROUTES.ADMIN_SANCTIONS,
        end: false,
        labelKey: 'admin_nav_sanctions',
        labelDefault: 'Kısıtlamalar',
        icon: ShieldBan,
      },
      {
        to: ROUTES.ADMIN_SUPPORT,
        end: false,
        labelKey: 'admin_nav_support',
        labelDefault: 'Yardım talepleri',
        icon: LifeBuoy,
      },
    ],
  },
  {
    titleKey: 'admin_nav_campaigns',
    titleDefault: 'Finans ve kampanya',
    items: [
      {
        to: ROUTES.ADMIN_ORDERS,
        end: false,
        labelKey: 'admin_nav_orders',
        labelDefault: 'Siparişler',
        icon: ShoppingBag,
      },
      {
        to: ROUTES.ADMIN_COUPONS,
        end: false,
        labelKey: 'admin_nav_coupons',
        labelDefault: 'Kuponlar',
        icon: Tag,
      },
      {
        to: ROUTES.ADMIN_ANNOUNCEMENTS,
        end: false,
        labelKey: 'admin_nav_announcements',
        labelDefault: 'Duyurular',
        icon: Megaphone,
      },
    ],
  },
  {
    titleKey: 'admin_nav_operations',
    titleDefault: 'Operasyon ve ekip',
    items: [
      {
        to: ROUTES.ADMIN_ACCOUNTS,
        end: false,
        labelKey: 'admin_nav_accounts',
        labelDefault: 'Yöneticiler',
        icon: UserCog,
      },
      {
        to: ROUTES.ADMIN_OUTBOX,
        end: false,
        labelKey: 'admin_nav_outbox',
        labelDefault: 'Outbox kuyruğu',
        icon: RefreshCw,
      },
      {
        to: ROUTES.ADMIN_AUDIT_LOGS,
        end: false,
        labelKey: 'admin_nav_audit_logs',
        labelDefault: 'Denetim kayıtları',
        icon: FileSearch,
      },
    ],
  },
];

const AdminShell = () => {
  const { t } = useTranslation();
  const { admin, logout } = useAdminAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuButtonRef = useRef(null);
  const drawerCloseRef = useRef(null);
  const closeMobileMenu = useCallback(() => setMobileMenuOpen(false), []);
  useEscapeKey(closeMobileMenu, mobileMenuOpen);
  // Focus moves into the drawer when it opens and back to the menu button when it closes.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (mobileMenuOpen) drawerCloseRef.current?.focus();
    else if (wasOpen.current) menuButtonRef.current?.focus();
    wasOpen.current = mobileMenuOpen;
  }, [mobileMenuOpen]);
  const [loggingOut, setLoggingOut] = useState(false);
  const navCounts = useAdminNavCounts().data;

  // Count next to a sidebar entry; `attention` marks work that is late or broken.
  const badges = {
    [ROUTES.ADMIN_TASKS]: { n: (admin?.assignedOpenTaskCount ?? 0) + (admin?.activeTaskCount ?? 0) },
    [ROUTES.ADMIN_MODERATION]: { n: navCounts?.pendingAppeals ?? 0 },
    [ROUTES.ADMIN_SUPPORT]: { n: navCounts?.overdueSupportRequests ?? 0, attention: true },
    [ROUTES.ADMIN_SANCTIONS]: { n: navCounts?.pendingSanctionApprovals ?? 0 },
    [ROUTES.ADMIN_OUTBOX]: { n: navCounts?.failedOutboxEvents ?? 0, attention: true },
  };
  const badgeTitle = {
    [ROUTES.ADMIN_TASKS]: t('admin_nav_badge_tasks', 'Üzerinizdeki açık görevler'),
    [ROUTES.ADMIN_MODERATION]: t('admin_nav_badge_appeals', 'Bekleyen itirazlar'),
    [ROUTES.ADMIN_SUPPORT]: t('admin_nav_badge_support', 'Yanıt süresi dolan talepler'),
    [ROUTES.ADMIN_SANCTIONS]: t('admin_nav_badge_sanctions', 'Onay bekleyen hesap kapatmalar'),
    [ROUTES.ADMIN_OUTBOX]: t('admin_nav_badge_outbox', 'Başarısız outbox kayıtları'),
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate(ROUTES.ADMIN_LOGIN, { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const renderNav = (onSelect) => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6" aria-label={t('admin_nav_aria', 'Yönetim menüsü')}>
      {NAV_GROUPS.map((group) => (
        <div key={group.titleKey}>
          <p className="px-2.5 mb-2 text-xs font-medium text-text-tertiary">{t(group.titleKey, group.titleDefault)}</p>
          <ul className="space-y-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              const badge = badges[item.to];
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onSelect}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-2.5 py-2 rounded text-sm font-medium transition-colors duration-150 ${
                        isActive
                          ? 'bg-background-secondary text-text-primary'
                          : 'text-text-secondary hover:bg-background-secondary hover:text-text-primary'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                    <span className="min-w-0 flex-1 truncate">{t(item.labelKey, item.labelDefault)}</span>
                    {badge?.n > 0 && (
                      <span
                        title={badgeTitle[item.to]}
                        className={`shrink-0 rounded-sm px-1.5 text-xs font-medium tabular-nums ${
                          badge.attention
                            ? 'bg-status-error-bg text-status-error-text'
                            : 'bg-background-tertiary text-text-secondary'
                        }`}
                      >
                        <span className="sr-only">{badgeTitle[item.to]}: </span>
                        {badge.n > 99 ? '99+' : badge.n}
                      </span>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const renderFooter = () => (
    <div className="p-3 border-t border-border-light space-y-2">
      {admin && (
        <div className="space-y-2 px-1 pb-1">
          <div className="flex items-center justify-between gap-2 px-1.5">
            <p className="truncate text-sm font-medium text-text-primary" title={admin.fullName}>
              {admin.fullName}
            </p>
            <span className="shrink-0 text-xs tabular-nums text-text-tertiary">{admin.adminNo}</span>
          </div>
          <AdminAvailabilitySwitch />
        </div>
      )}
      <button
        type="button"
        onClick={handleLogout}
        disabled={loggingOut}
        className="w-full flex items-center gap-2 px-2.5 py-2 rounded text-sm font-medium text-status-error hover:bg-background-secondary disabled:opacity-50 transition-colors duration-150"
      >
        <LogOut className="w-4 h-4 shrink-0" strokeWidth={1.5} />
        <span>{t('admin_logout', 'Çıkış yap')}</span>
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-background-page flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-background-primary border-r border-border-light">
        <div className="h-14 px-4 flex items-center justify-between border-b border-border-light">
          <Link to={ROUTES.ADMIN_TASKS} className="flex items-center gap-2.5 text-text-primary">
            <BrandMark />
            <span className="text-xs font-medium px-2 py-0.5 rounded-sm bg-background-secondary text-text-secondary">
              {t('admin_badge', 'Yönetim')}
            </span>
          </Link>
        </div>

        {renderNav()}
        {renderFooter()}
      </aside>

      {/* Mobile Header */}
      <header className="md:hidden h-14 px-4 bg-background-primary border-b border-border-light flex items-center justify-between sticky top-0 z-20">
        <Link to={ROUTES.ADMIN_TASKS} className="flex items-center gap-2 text-text-primary">
          <BrandMark />
          <span className="text-xs font-medium px-2 py-0.5 rounded-sm bg-background-secondary text-text-secondary">
            {t('admin_badge', 'Yönetim')}
          </span>
        </Link>
        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-controls="admin-mobile-menu"
          className="h-10 w-10 inline-flex items-center justify-center rounded text-text-secondary hover:bg-background-secondary transition-colors duration-150"
          aria-label={t('admin_toggle_menu', 'Menüyü aç/kapat')}
        >
          {mobileMenuOpen ? (
            <X className="w-5 h-5" strokeWidth={1.5} />
          ) : (
            <Menu className="w-5 h-5" strokeWidth={1.5} />
          )}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          id="admin-mobile-menu"
          className="md:hidden fixed inset-0 z-30 flex"
          role="dialog"
          aria-modal="true"
          aria-label={t('admin_panel_title', 'Yönetim paneli')}
        >
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileMenuOpen(false)} aria-hidden="true" />
          <div className="relative w-64 max-w-full bg-background-primary border-r border-border-light flex flex-col h-full">
            <div className="h-14 px-4 flex items-center justify-between border-b border-border-light">
              <span className="text-sm font-semibold text-text-primary">
                {t('admin_panel_title', 'Yönetim paneli')}
              </span>
              <button
                ref={drawerCloseRef}
                type="button"
                onClick={closeMobileMenu}
                aria-label={t('admin_close_menu', 'Menüyü kapat')}
                className="h-9 w-9 inline-flex items-center justify-center rounded text-text-secondary hover:bg-background-secondary"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            {renderNav(() => setMobileMenuOpen(false))}
            {renderFooter()}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 md:pl-64 min-w-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <LazyOutlet />
        </div>
      </main>
    </div>
  );
};

export default AdminShell;
