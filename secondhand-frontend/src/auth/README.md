# Auth UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`auth`](../../../src/main/java/com/serhat/secondhand/auth/README.md)
> - **Architecture Deep Dive:** [`docs/auth-jwt-and-security-architecture.md`](../../../docs/auth-jwt-and-security-architecture.md)

Login, two-step registration, account verification, password reset and Google sign-in.

## 1. Route Map & Entry Points

| Path | Page | Access |
|---|---|---|
| `/auth/callback` | `OAuthCallbackPage` | Public |
| `/auth/complete` | `OAuthCompletePage` | Public |
| `/auth/error` | `OAuthErrorPage` | Public |
| `/change-password` | `ChangePasswordPage` | Protected |
| `/forgot-password` | `ForgotPasswordPage` | Public |
| `/login` | `LoginPage` | Public |
| `/register` | `RegisterPage` | Public |
| `/verify-account` | `AccountVerificationPage` | Protected |

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Invalidated / updated key | By |
|---|---|
| `QUERY_KEYS.membership.all` | `AuthProvider.jsx` |

## 3. Module Rules
- **Session:** tokens live only in the `HttpOnly` cookies `sh_at` and `sh_rt`. `tokenStorage.js` keeps the user object for a fast first render and strips every field whose name contains `password`, `token`, `secret` or `key`.
- **Refresh:** the shared 401 refresh is described in [`common`](../common/README.md). When it fails, `AuthProvider` clears the user and the query cache; a protected page then opens the login prompt. A guest's failed refresh does nothing.
- **Shared look:** auth pages are built from `AuthPrimitives.jsx` (`AuthCard`, `AuthHeader`, `AuthField`, `PasswordField`, `PasswordRules`, `GoogleButton`).
- **`OAuthErrorPage`** shows fixed text and never renders the `message` URL parameter.
- **Password policy:** `PASSWORD_RULES` / `getPasswordError` in `utils/passwordRules.js` mirror the backend `@Pattern` (min 8, upper, lower, digit, one of `@$!%*?&.`, no other characters). Change both sides together.
- **After a password change** the backend has ended every session, so `ChangePasswordPage` logs out locally and opens the login page.
- **Registration:** `useRegisterForm.js` formats `phone` (`formatPhoneNumber`) and `birthdate` (DD/MM/YYYY) while typing; required agreements come from `useRegisterAgreements`.
