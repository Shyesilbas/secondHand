# Notification UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`notification`](../../../src/main/java/com/serhat/secondhand/notification/README.md)
> - **Architecture Deep Dive:** [`docs/notification-feed-and-broadcast-architecture.md`](../../../docs/notification-feed-and-broadcast-architecture.md)

## 1. Route Map & Entry Points

- `/notifications` redirects to `/inbox?tab=notifications` (`AppRoutes.jsx`); `InboxNotificationsPanel` renders inside `InboxPage`.
- `NotificationProvider` (`useNotification`): `showSuccess`, `showWarning` and `showInfo` are corner toasts that close by themselves; `showError` and `addNotification` open a dialog unless they get `toast: true`. `showConfirmation(title, message, onConfirm, options)` asks first; deletes and other losses pass `danger: true` and a `confirmLabel` that names the action. `showSuccess(null, message)` and `showError(null, message)` use the translated default title.
- `InAppNotificationProvider`: unread count, mark-as-read actions and the live connection for the whole app.

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.notifications.all` | `useNotificationFeed.js` |
| `QUERY_KEYS.notifications.feed(user?.id, view)` | `useNotificationFeed.js` |

| Invalidated / updated key | By |
|---|---|
| `QUERY_KEYS.badgeCounts(user?.id)` | `useInAppNotifications.js` |
| `QUERY_KEYS.notifications.all` | `useInAppNotifications.js` |

## 3. Live Updates

- `useNotificationWebSocket` runs on `common/hooks/useStompConnection.js` and subscribes to `/user/{userId}/notifications` and `/topic/notifications`.
- A new notification raises the count in the badge cache and refetches the feed (`GET /api/v1/notifications?page&size&unreadOnly`). There is no polling; the badge refreshes with its own stale time.

## 4. Notification Types & Navigation
`getNotificationTargetRoute` (`notificationConstants.js`) maps `NotificationType` to a route:
- `ORDER_CREATED`, `ORDER_STATUS_CHANGED`, `ORDER_COMPLETED`, `ORDER_REFUNDED` -> the buyer's order page (`/profile/orders/:orderId`); `ORDER_RECEIVED` -> the seller's (`/profile/i-sold/:orderId`); `ORDER_CANCELLED` -> the side its stored link names. Without an order id they open the list.
- `ORDER_RECEIVED`, `LISTING_SOLD` -> `/profile/i-sold`.
- `PAYMENT_SUCCESS` -> listing detail, profile or `/ewallet` depending on metadata; `PAYMENT_FAILED` -> `/ewallet`.
- `COMPLAINT_REVIEWED`, `MODERATION_SANCTION`, `MODERATION_APPEAL_DECIDED` -> `/complaints`.
- `ACCOUNT_SANCTION` (admin sanction applied, changed, lifted or expired) -> `/restrictions`.
- `SUPPORT_REQUEST_RESOLVED` -> `/support-requests` (metadata `supportRequestNo` fills the message).
- `AGREEMENT_UPDATED` -> `/agreements`; other types fall back to `actionUrl`.
