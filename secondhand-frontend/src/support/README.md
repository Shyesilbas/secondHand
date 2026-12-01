# Support UI Module

"Yardım iste" on orders and payment records, and the user's own help request list.

> [!NOTE]
> - **Backend:** [`support`](../../../src/main/java/com/serhat/secondhand/support/README.md) · admin side in [`admin`](../admin/README.md)
> - **Deep dive:** [`docs/admin-panel-identity-and-task-management.md`](../../../docs/admin-panel-identity-and-task-management.md)

## 1. Scope & Route Map

| Path | Page | Access |
|---|---|---|
| `/support-requests` | `MySupportRequestsPage` | Authenticated |

| Embedded entry | Where |
|---|---|
| `SupportRequestButton` (subject `ORDER`, every order line selectable) | `OrderDetailsModal` footer |
| `SupportRequestButton` (subject `PAYMENT`, category preset to payment issue) | `PaymentReceiptModal` footer |
| `SupportRequestModal` (subject `SANCTION`, category fixed to `SANCTION_APPEAL`) | `MyRestrictionsPage` appeal button |

## 2. React Query Keys

| Query key | Defined in |
|---|---|
| `['support', 'mine', filters]` (`SUPPORT_QUERY_KEYS.mine`) | `useSupportRequests.js` |

| Invalidated / updated key | By |
|---|---|
| `['support']` | `useCreateSupportRequest` |

## 3. Module Rules

- **Subject shape:** `SupportRequestModal` takes `{ type, orderId | paymentId, label, currency, items: [{ id, title, quantity, totalPrice }], defaultCategory }`; `orderId` is the order's numeric id, `paymentId` the payment UUID. A `SANCTION` subject carries `sanctionId` and no lines; the backend accepts it only for the user's own running admin sanction with no other open request.
- **Line selection:** a multi-line order needs at least one selected line; a single line is preselected; payment requests send no lines; the backend uses the payment's own line or keeps the request about the whole payment.
- **One open request per record:** the modal first loads `GET /v1/support-requests/me` for the record and shows the open request instead of the form while one exists.
- **Limits:** message length `SUPPORT_MESSAGE_MIN`..`SUPPORT_MESSAGE_MAX` (10..2000), mirrored from `CreateSupportRequestRequest`.
- **Answer:** the admin reply arrives as a `SUPPORT_REQUEST_RESOLVED` notification that opens `/support-requests`.
- **Entry points:** the header profile menu and the account hub sidebar link `/support-requests` (`headerMenuConfig.js`, `accountHubSections.js`), and the header search finds it through `APP_PAGES` ("yardım talebi").
