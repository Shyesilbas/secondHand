# Security Audit UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`user`](../../../src/main/java/com/serhat/secondhand/user/README.md)
> - **Architecture Deep Dive:** [`docs/auth-jwt-and-security-architecture.md`](../../../docs/auth-jwt-and-security-architecture.md)

Account security page: login and password events, recognized devices and closing every session.

## 1. Route Map & Entry Points

| Path | Page | Access |
|---|---|---|
| `/security` | `SecurityPage` | Protected |

| Embedded entry | Where |
|---|---|
| `LogDetailModal` | Full event record, opened from a `SecurityActivityList` row. |
| `RevokeSessionsModal` | Confirmation before closing every session. |

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.auditLogs(userEmail, currentPage, pageSize)` | `useAuditLogsPagination.js` |

## 3. Module Rules
- **Close all sessions:** `authService.revokeAllSessions` ends every session, this one included; the page then logs out and goes to `/login`.
- **Summary cards:** `SecuritySummary` shows the total event count and the failed attempts on the loaded page only.
- **Filters:** `eventType` and `eventStatus` values come from the backend audit enums (`useAuditLogsPagination`); pages are zero-based.
