# Emails UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`email`](../../../src/main/java/com/serhat/secondhand/email/README.md)
> - **Architecture Deep Dive:** [`docs/email-architecture-and-event-driven-dispatch.md`](../../../docs/email-architecture-and-event-driven-dispatch.md)

## 1. Route Map

- `/emails` redirects to `/inbox?tab=emails` (`AppRoutes.jsx`); `EmailsPage` renders inside `InboxPage`.

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.emails.minePage(user?.id, page, filterType)` | `EmailsPage.jsx` |

| Invalidated / updated key | By |
|---|---|
| `QUERY_KEYS.badgeCounts(user?.id)` | `EmailsPage.jsx` |
| `QUERY_KEYS.emails.mine(user?.id)` | `EmailsPage.jsx` |
| `QUERY_KEYS.emails.minePage(user?.id, page, filterType)` | `EmailsPage.jsx` |

## 3. Module Rules
- Mail HTML is rendered by the backend (Thymeleaf). `getProcessedContent` (`emails.js`) hides the template header and recolors the mail for the reading pane, so its palette follows the theme tokens in light and dark mode and must change with them. `EmailContent` shows it in an `iframe` whose `sandbox` does not allow scripts, and grows the frame to the content height.
- Reading or deleting a mail also refreshes the header badge counts.
