import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext.jsx';
import { ROUTES } from '../constants/routes.js';
import RouteLoader from './RouteLoader.jsx';

// Layouts - Always loaded
import MainLayout from '../components/layout/MainLayout.jsx';
import AuthLayout from '../components/layout/AuthLayout.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';
import PublicRoute from './PublicRoute.jsx';

// Critical Routes - Eager loaded (always needed on initial load)
import HomePage from '../../home/pages/HomePage.jsx';

const AboutPage = lazy(() => import('../../home/pages/AboutPage.jsx'));
const FeesPage = lazy(() => import('../../fees/pages/FeesPage.jsx'));

// High Priority - Lazy loaded (frequently accessed)
const ListingsPage = lazy(() => import('../../listing/pages/ListingsPage.jsx'));
const ListingDetailPage = lazy(() => import('../../listing/pages/ListingDetailPage.jsx'));
const ListingsPrefilterPage = lazy(() => import('../../listing/pages/ListingsPrefilterPage.jsx'));

// Auth Pages - Lazy loaded
const LoginPage = lazy(() => import('../../auth/pages/LoginPage.jsx'));
const RegisterPage = lazy(() => import('../../auth/pages/RegisterPage.jsx'));
const ForgotPasswordPage = lazy(() => import('../../auth/pages/ForgotPasswordPage.jsx'));
const ChangePasswordPage = lazy(() => import('../../auth/pages/ChangePasswordPage.jsx'));
const AccountVerificationPage = lazy(() => import('../../auth/pages/AccountVerificationPage.jsx'));
const OAuthCallbackPage = lazy(() => import('../../auth/pages/OAuthCallbackPage.jsx'));
const OAuthErrorPage = lazy(() => import('../../auth/pages/OAuthErrorPage.jsx'));
const OAuthCompletePage = lazy(() => import('../../auth/pages/OAuthCompletePage.jsx'));

// User Pages - Lazy loaded
const AccountHubPage = lazy(() => import('../../user/pages/AccountHubPage.jsx'));
const ProfilePage = lazy(() => import('../../user/pages/ProfilePage.jsx'));
const UserProfilePage = lazy(() => import('../../user/pages/UserProfilePage.jsx'));

// Listing Management - Lazy loaded
const MyListingsPage = lazy(() => import('../../listing/pages/MyListingsPage.jsx'));
const CreateListingPage = lazy(() => import('../../listing/pages/CreateListingPage.jsx'));
const EditListingPage = lazy(() => import('../../listing/pages/EditListingPage.jsx'));

// Dashboard Pages - Lazy loaded (heavy with charts)
const SellerDashboardPage = lazy(() => import('../../dashboard/pages/SellerDashboardPage.jsx'));
const BuyerDashboardPage = lazy(() => import('../../dashboard/pages/BuyerDashboardPage.jsx'));

// Chat & Communication - Lazy loaded
const AuraChatPage = lazy(() => import('../../ai/pages/AuraChatPage.jsx'));
const InboxPage = lazy(() => import('../../inbox/pages/InboxPage.jsx'));
const LegacyChatInboxRedirect = () => {
  const [sp] = useSearchParams();
  const room = sp.get('room');
  const q = new URLSearchParams();
  q.set('tab', 'chat');
  if (room) {
    q.set('room', room);
  }
  return <Navigate to={`${ROUTES.INBOX}?${q.toString()}`} replace />;
};

// Forum - Lazy loaded
const ForumPage = lazy(() => import('../../forum/pages/ForumPage.jsx'));

// Shopping & Orders - Lazy loaded
const ShoppingCartPage = lazy(() => import('../../cart/pages/ShoppingCartPage.jsx'));
const CheckoutPage = lazy(() => import('../../cart/pages/CheckoutPage.jsx'));
const OrderSuccessPage = lazy(() => import('../../order/pages/OrderSuccessPage.jsx'));
const MyOrdersPage = lazy(() => import('../../order/pages/MyOrdersPage.jsx'));
const ISoldPage = lazy(() => import('../../order/pages/ISoldPage.jsx'));
const OrderShipmentPage = lazy(() => import('../../order/pages/OrderShipmentPage.jsx'));
const OrderDetailPage = lazy(() => import('../../order/pages/OrderDetailPage.jsx'));

// Favorites & Lists - Lazy loaded
const FavoritesPage = lazy(() => import('../../favorites/pages/FavoritesPage'));
const FavoriteListDetailPage = lazy(() => import('../../favoritelist/pages/FavoriteListDetailPage.jsx'));

// Payments - Lazy loaded
const PaymentsPage = lazy(() => import('../../payments/pages/PaymentsPage.jsx'));
const PayListingFeePage = lazy(() => import('../../payments/pages/PayListingFeePage.jsx'));
const PaymentMethodsPage = lazy(() => import('../../payments/pages/PaymentMethodsPage.jsx'));

// Reviews & Ratings - Lazy loaded
const UserReviewsPage = lazy(() => import('../../reviews/pages/UserReviewsPage.jsx'));

// Other Features - Lazy loaded
const ComplaintsPage = lazy(() => import('../../complaint/pages/ComplaintsPage.jsx'));
const MySupportRequestsPage = lazy(() => import('../../support/pages/MySupportRequestsPage.jsx'));
const MyRestrictionsPage = lazy(() => import('../../complaint/pages/MyRestrictionsPage.jsx'));
const AgreementsPage = lazy(() => import('../../agreements/pages/AgreementsPage.jsx'));
const SecurityPage = lazy(() => import('../../audit/pages/SecurityPage.jsx'));
const SellerCampaignsPage = lazy(() => import('../../campaign/pages/MyCouponsPage.jsx'));
const ShowcasesPage = lazy(() => import('../../showcase/pages/ShowcasesPage.jsx'));
const MyShowcasesPage = lazy(() => import('../../showcase/pages/MyShowcasesPage.jsx'));
const PlatformCouponsPage = lazy(() => import('../../coupon/pages/PlatformCouponsPage.jsx'));
// Admin session, guard and shell load only under /admin.
const AdminAuthLayout = lazy(() => import('../../admin/components/AdminAuthLayout.jsx'));
const AdminRoute = lazy(() => import('./AdminRoute.jsx'));
const AdminShell = lazy(() => import('../../admin/components/AdminShell.jsx'));
const AdminLoginPage = lazy(() => import('../../admin/pages/AdminLoginPage.jsx'));
const AdminClosedTasksPage = lazy(() => import('../../admin/pages/AdminClosedTasksPage.jsx'));
const AdminTasksPage = lazy(() => import('../../admin/pages/AdminTasksPage.jsx'));
const AdminAccountsPage = lazy(() => import('../../admin/pages/AdminAccountsPage.jsx'));
const AdminUsersPage = lazy(() => import('../../admin/pages/AdminUsersPage.jsx'));
const AdminListingsPage = lazy(() => import('../../admin/pages/AdminListingsPage.jsx'));
const AdminModerationPage = lazy(() => import('../../admin/pages/AdminModerationPage.jsx'));
const AdminOrdersPage = lazy(() => import('../../admin/pages/AdminOrdersPage.jsx'));
const AdminAnnouncementsPage = lazy(() => import('../../admin/pages/AdminAnnouncementsPage.jsx'));
const AdminCouponsPage = lazy(() => import('../../admin/pages/AdminCouponsPage.jsx'));
const AdminOutboxPage = lazy(() => import('../../admin/pages/AdminOutboxPage.jsx'));
const AdminAuditLogsPage = lazy(() => import('../../admin/pages/AdminAuditLogsPage.jsx'));
const AdminUserDetailPage = lazy(() => import('../../admin/pages/AdminUserDetailPage.jsx'));
const AdminComplaintCasePage = lazy(() => import('../../admin/pages/AdminComplaintCasePage.jsx'));
const AdminSupportPage = lazy(() => import('../../admin/pages/AdminSupportPage.jsx'));
const AdminSanctionsPage = lazy(() => import('../../admin/pages/AdminSanctionsPage.jsx'));
const AdminSupportDetailPage = lazy(() => import('../../admin/pages/AdminSupportDetailPage.jsx'));
const AdminOrderDetailPage = lazy(() => import('../../admin/pages/AdminOrderDetailPage.jsx'));
const OffersPage = lazy(() => import('../../offer/pages/OffersPage.jsx'));

const AppRoutes = () => {
  const authContext = useAuth();
  const { isLoading } = authContext;
  if (isLoading) {
    return <RouteLoader />;
  }
  return (
    <Suspense fallback={<RouteLoader />}>
      <Routes>
        {/* Public Routes with Auth Layout */}
        <Route element={<AuthLayout />}>
          <Route
            path={ROUTES.LOGIN}
            element={
              <PublicRoute>
                <LoginPage />
              </PublicRoute>
            }
          />
          <Route
            path={ROUTES.AUTH_CALLBACK}
            element={
              <PublicRoute>
                <OAuthCallbackPage />
              </PublicRoute>
            }
          />
          <Route
            path={ROUTES.AUTH_ERROR}
            element={
              <PublicRoute>
                <OAuthErrorPage />
              </PublicRoute>
            }
          />
          <Route
            path={ROUTES.AUTH_COMPLETE}
            element={
              <PublicRoute>
                <OAuthCompletePage />
              </PublicRoute>
            }
          />
          <Route
            path={ROUTES.REGISTER}
            element={
              <PublicRoute>
                <RegisterPage />
              </PublicRoute>
            }
          />
          <Route
            path={ROUTES.FORGOT_PASSWORD}
            element={
              <PublicRoute>
                <ForgotPasswordPage />
              </PublicRoute>
            }
          />
        </Route>

        {/* Public Routes with Main Layout */}
        <Route element={<MainLayout />}>
          <Route path={ROUTES.HOME} element={<HomePage />} />
          <Route path={ROUTES.ABOUT} element={<AboutPage />} />
          <Route path={ROUTES.FEES} element={<FeesPage />} />
          <Route path={ROUTES.LISTINGS_PREFILTER} element={<ListingsPrefilterPage />} />
          <Route path={ROUTES.LISTINGS} element={<ListingsPage />} />
          <Route path={ROUTES.SHOWCASES} element={<ShowcasesPage />} />
          <Route path={ROUTES.FORUM} element={<ForumPage />} />
          <Route path={ROUTES.LISTING_DETAIL(':id')} element={<ListingDetailPage />} />
          <Route path={ROUTES.FAVORITE_LIST_DETAIL(':listId')} element={<FavoriteListDetailPage />} />
        </Route>

        {/* Protected Routes with Main Layout */}
        <Route
          element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          }
        >
          <Route path={ROUTES.DASHBOARD} element={<AccountHubPage />} />
          <Route path={ROUTES.SELLER_DASHBOARD} element={<SellerDashboardPage />} />
          <Route path={ROUTES.BUYER_DASHBOARD} element={<BuyerDashboardPage />} />
          <Route path={ROUTES.PROFILE} element={<ProfilePage />} />
          <Route path={ROUTES.CHANGE_PASSWORD} element={<ChangePasswordPage />} />
          <Route path={ROUTES.VERIFY_ACCOUNT} element={<AccountVerificationPage />} />
          <Route path={ROUTES.MY_LISTINGS} element={<MyListingsPage />} />
          <Route path={ROUTES.COMPLAINTS} element={<ComplaintsPage />} />
          <Route path={ROUTES.SUPPORT_REQUESTS} element={<MySupportRequestsPage />} />
          <Route path={ROUTES.MY_RESTRICTIONS} element={<MyRestrictionsPage />} />
          <Route path={ROUTES.FAVORITES} element={<FavoritesPage />} />
          <Route path={ROUTES.CREATE_LISTING} element={<CreateListingPage />} />
          <Route
            path={ROUTES.CREATE_LISTING_SUBTYPE(':listingType')}
            element={<Navigate to={ROUTES.CREATE_LISTING} replace />}
          />
          <Route path={ROUTES.PAY_LISTING_FEE} element={<PayListingFeePage />} />
          <Route path={ROUTES.PAYMENT_METHODS} element={<PaymentMethodsPage />} />
          <Route path={ROUTES.EWALLET} element={<PaymentMethodsPage />} />
          <Route path={ROUTES.MY_SHOWCASES} element={<MyShowcasesPage />} />
          <Route path={ROUTES.MY_LISTS} element={<Navigate to={ROUTES.FAVORITES_LISTS} replace />} />
          <Route path={ROUTES.PAYMENTS} element={<PaymentsPage />} />
          <Route path={ROUTES.INBOX} element={<InboxPage />} />
          <Route path={ROUTES.EMAILS} element={<Navigate to={`${ROUTES.INBOX}?tab=emails`} replace />} />
          <Route path={ROUTES.NOTIFICATIONS} element={<Navigate to={`${ROUTES.INBOX}?tab=notifications`} replace />} />
          <Route path={ROUTES.CHAT} element={<LegacyChatInboxRedirect />} />
          <Route path={ROUTES.AURA_CHAT} element={<AuraChatPage />} />
          <Route path={ROUTES.USER_PROFILE(':userId')} element={<UserProfilePage />} />
          <Route path={ROUTES.USER_REVIEWS(':userId')} element={<UserReviewsPage />} />
          <Route path={ROUTES.REVIEWS_RECEIVED(':userId')} element={<UserReviewsPage />} />
          <Route path={ROUTES.REVIEWS_GIVEN(':userId')} element={<UserReviewsPage />} />
          <Route path={ROUTES.EDIT_LISTING(':id')} element={<EditListingPage />} />
          <Route path={ROUTES.AGREEMENTS} element={<AgreementsPage />} />
          <Route path={ROUTES.AGREEMENTS_ALL} element={<AgreementsPage />} />
          <Route path={ROUTES.MY_ORDERS} element={<MyOrdersPage />} />
          <Route path={ROUTES.MY_ORDER_DETAIL(':orderId')} element={<OrderDetailPage />} />
          <Route path={`${ROUTES.MY_ORDERS}/:orderId/shipment`} element={<OrderShipmentPage />} />
          <Route path={ROUTES.I_SOLD} element={<ISoldPage />} />
          <Route path={ROUTES.SOLD_ORDER_DETAIL(':orderId')} element={<OrderDetailPage />} />
          <Route path={`${ROUTES.I_SOLD}/:orderId/shipment`} element={<OrderShipmentPage />} />
          <Route path={ROUTES.SECURITY} element={<SecurityPage />} />
          <Route path={ROUTES.SHOPPING_CART} element={<ShoppingCartPage />} />
          <Route path={ROUTES.CHECKOUT} element={<CheckoutPage />} />
          <Route path={ROUTES.ORDER_SUCCESS} element={<OrderSuccessPage />} />
          <Route path={ROUTES.PLATFORM_COUPONS} element={<PlatformCouponsPage />} />
          <Route path={ROUTES.SELLER_CAMPAIGNS} element={<SellerCampaignsPage />} />
          <Route path={ROUTES.MY_COUPONS} element={<Navigate to={ROUTES.SELLER_CAMPAIGNS} replace />} />
          <Route path={ROUTES.OFFERS} element={<OffersPage />} />
        </Route>

        {/* Dedicated Isolated Admin Portal (AdminAccount session via sh_admin_at) */}
        <Route element={<AdminAuthLayout />}>
          <Route path={ROUTES.ADMIN_LOGIN} element={<AdminLoginPage />} />
          <Route
            path={ROUTES.ADMIN}
            element={
              <AdminRoute>
                <AdminShell />
              </AdminRoute>
            }
          >
            <Route index element={<Navigate to={ROUTES.ADMIN_TASKS} replace />} />
            <Route path="closed-tasks" element={<AdminClosedTasksPage />} />
            <Route path="tasks" element={<AdminTasksPage />} />
            <Route path="accounts" element={<AdminAccountsPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="listings" element={<AdminListingsPage />} />
            <Route path="moderation" element={<AdminModerationPage />} />
            <Route path="orders" element={<AdminOrdersPage />} />
            <Route path="announcements" element={<AdminAnnouncementsPage />} />
            <Route path="coupons" element={<AdminCouponsPage />} />
            <Route path="outbox" element={<AdminOutboxPage />} />
            <Route path="users/:userId" element={<AdminUserDetailPage />} />
            <Route path="moderation/complaints/:complaintId" element={<AdminComplaintCasePage />} />
            <Route path="sanctions" element={<AdminSanctionsPage />} />
            <Route path="support" element={<AdminSupportPage />} />
            <Route path="support/:requestId" element={<AdminSupportDetailPage />} />
            <Route path="orders/:orderNumber" element={<AdminOrderDetailPage />} />
            <Route path="audit-logs" element={<AdminAuditLogsPage />} />
          </Route>
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
      </Routes>
    </Suspense>
  );
};
export default AppRoutes;
