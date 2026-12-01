# Admin UI Module

Isolated operator panel: task queue with auto-assignment, complaint cases, help requests, users, listings, orders, coupons, outbox and audit logs. Every record links to the records around it.

> [!NOTE]
> - **Backend:** [`admin`](../../../src/main/java/com/serhat/secondhand/admin/README.md) · [`support`](../../../src/main/java/com/serhat/secondhand/support/README.md) · [`coupon`](../../../src/main/java/com/serhat/secondhand/coupon/README.md)
> - **Deep dives:** [`docs/admin-panel-identity-and-task-management.md`](../../../docs/admin-panel-identity-and-task-management.md) · [`docs/pricing-coupon-and-campaign-architecture.md`](../../../docs/pricing-coupon-and-campaign-architecture.md)

## 1. Scope & Route Map

All pages except login render inside `AdminShell` behind `AdminRoute`.

| Path | Page | Access |
|---|---|---|
| `/admin/login` | `AdminLoginPage` | Public |
| `/admin` | redirects to `/admin/tasks` | Admin |
| `/admin/closed-tasks` | `AdminClosedTasksPage` (tasks the signed-in admin closed, monthly and 6-month counts) | Admin |
| `/admin/tasks` | `AdminTasksPage` (mine / pool / all) | Admin |
| `/admin/accounts` | `AdminAccountsPage` (availability and load per admin) | Admin |
| `/admin/users` | `AdminUsersPage` | Admin |
| `/admin/users/:userId` | `AdminUserDetailPage` (counts, restrictions, account actions) | Admin |
| `/admin/listings` | `AdminListingsPage` | Admin |
| `/admin/moderation` | `AdminModerationPage` (complaints and appeals tabs) | Admin |
| `/admin/moderation/complaints/:complaintId` | `AdminComplaintCasePage` (decision and appeal decision) | Admin |
| `/admin/sanctions` | `AdminSanctionsPage` (counters, pending approvals, filters, live search) | Admin |
| `/admin/support` | `AdminSupportPage` | Admin |
| `/admin/support/:requestId` | `AdminSupportDetailPage` (answer and close) | Admin |
| `/admin/orders` | `AdminOrdersPage` | Admin |
| `/admin/orders/:orderNumber` | `AdminOrderDetailPage` (read-only) | Admin |
| `/admin/announcements` | `AdminAnnouncementsPage` | Admin |
| `/admin/coupons` | `AdminCouponsPage` | Admin |
| `/admin/outbox` | `AdminOutboxPage` | Admin |
| `/admin/audit-logs` | `AdminAuditLogsPage` | Admin |

## 2. React Query Keys

Key factory: `ADMIN_QUERY_KEYS` in `constants/adminQueryKeys.js`; hooks in `hooks/useAdminQueries.js`.

| Query key | Defined in |
|---|---|
| `['admin', 'auth', 'me']` | `AdminAuthContext.jsx` |
| `['admin', 'nav-counts']`, `['admin', 'accounts']`, `['admin', 'accounts', id, 'monthly-stats']` | `useAdminQueries.js` |
| `['admin', 'tasks', 'list', filters]` | `useAdminQueries.js` |
| `['admin', 'users', 'list' \| 'detail', ...]`, `['admin', 'listings', 'list', filters]` | `useAdminQueries.js` |
| `['admin', 'moderation', 'complaints' \| 'appeals' \| 'case', ...]` | `useAdminQueries.js` |
| `['admin', 'orders', 'list' \| 'detail', ...]`, `['admin', 'support', 'list' \| 'detail', ...]` | `useAdminQueries.js` |
| `['admin', 'sanctions', 'list' \| 'stats' \| 'recommendation', ...]` | `useAdminQueries.js` |
| `['admin', 'coupons']`, `['admin', 'coupons', 'audience-stats', audience, days]` | `useAdminQueries.js` |
| `['admin', 'audit-logs', filters]`, `['admin', 'outbox', 'summary' \| 'list', ...]` | `useAdminQueries.js` |

| Invalidated / updated key | By |
|---|---|
| every `['admin', ...]` key except `['admin', 'auth', ...]`, then `['admin', 'auth', 'me']` | `useAdminMutation` (all admin writes) |

## 3. Module Rules

- **Session isolation:** `AdminAuthProvider` reads `/v1/admin/auth/me`; `interceptors.js` refreshes 401s on `/v1/admin/**` only against `/v1/admin/auth/refresh` and never touches the customer session. Logout drops every `['admin']` query; the backend also sets the admin `AWAY`.
- **Availability:** `AdminAvailabilitySwitch` in the shell footer calls `PUT /v1/admin/accounts/me/availability`. Only `AVAILABLE` admins receive new tasks; the tasks page shows a hint otherwise.
- **One list setup for every page:** every list page (accounts, audit logs, outbox and coupons included) uses `AdminQueryState`, `AdminTable` / `AdminCell`, `AdminStatusDot` with a `constants/adminLabels.js` group, `fmtDateTime` and a hook from `useAdminQueries.js`; writes go through `useAdminMutation`. The coupon list is unpaged on the backend, so `AdminCouponsPage` filters and pages it in the browser. Audit rows show the admin action name from `utils/adminAuditActions.js` (shared with `AdminAuditTrail`) and link the user.
- **Filters live in the URL:** list pages read filters through `useAdminUrlFilters`, so cross-links are plain links: `?sellerId=` on listings and orders, `?buyerId=` on orders, `?userId=` / `?listingId=` on moderation, `?userId=` / `?orderId=` on support, `?view=pool` and `?assignedAdminId=` on tasks.
- **Decisions happen on the record:** complaint, appeal and help-request tasks show "Kaydı aç" instead of a close button; `AdminTaskStrip` on the record page shows the task, its SLA, claim and reassign (`AdminAssignTaskModal`).
- **Labels:** enum values go through `enumLabel` / `AdminStatusDot` (`constants/adminLabels.js`); never render raw enums.
- **Sanctions:** every restriction is its own record. `AdminSanctionModal` (opened from the user, complaint case and help request pages, which pass `complaintId` / `supportRequestId` / `orderNumber` as links) sends either chosen actions with an end (1, 3, 7, 30 days or a date) or an account block (end optional), a reason category, a user message (prefilled from `sanctionTemplates.js`, emailed to the user) and a required internal note. `AdminSanctionList` shows the history and lets an admin change the end or lift with a reason. The old status and restriction endpoints are gone. The modal shows the `SanctionEscalationPolicy` suggestion for the chosen reason (`useSanctionRecommendation`), applies it on "Öneriyi uygula" and warns when the choice is lighter. An account block goes to a second admin: the list shows Onayla / Reddet to others and Geri çek to the requester, and the tasks page hides Üstlen for the excluded requester.
- **Open-only status filter:** the complaint and help-request status selects offer "Açık olanlar" (`openStatusOptions`, value `OPEN_STATUS_FILTER`, sent as `open=true`).
- **Confirm before mass sends:** the system notification and the commission email both open a confirm modal before going to every user.
- **Coupon form errors:** `couponFormUtils.js` throws `CouponFieldError` (field plus message) and backend `validationErrors` are mapped the same way; `AdminCouponFormModal` shows them under the field.
- **Shell:** the sidebar has no store link; the logo opens the task list. Entries carry count badges: own queue (`assignedOpenTaskCount + activeTaskCount` from the session), pending appeals, pending approvals, and in the error tone overdue help requests and failed outbox events (`useAdminNavCounts`, `['admin', 'nav-counts']`).
- **Task views:** "Bana atananlar" sends `open=true` and offers only open statuses; closed work is on `/admin/closed-tasks`.
- **Mobile menu:** the drawer is a labelled dialog, closes on Escape, moves focus to its close button and back to the menu button.
- **Live search:** list pages use `AdminSearchField` (debounced, Enter applies at once, clear button) for their text filter.
- **Live queues:** sidebar counts, tasks, moderation, support, sanctions, sanction stats and the admin session poll every `ADMIN_LIVE_REFRESH_MS` (30 s, `useAdminQueries.js`) while the tab is visible.
- **Coupons:** `adminCouponApi.js` (`/v1/admin/coupons`); audience selection previews the recipient count via `audienceStats` before publishing.
