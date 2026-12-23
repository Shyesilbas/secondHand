# Payments UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`payment`](../../../src/main/java/com/serhat/secondhand/payment/README.md)
> - **Architecture Deep Dive:** [`docs/payment-strategy-and-provider-extension-guide.md`](../../../docs/payment-strategy-and-provider-extension-guide.md)

## 1. Executive Summary & Route Map

| Path | Page | Access |
|---|---|---|
| `/ewallet` | `PaymentMethodsPage` (wallet page; backend notifications link here) | Protected |
| `/payment-methods` | `PaymentMethodsPage` | Protected |
| `/payments` | `PaymentsPage` | Protected |
| `/payments/listing-fee` | `PayListingFeePage` | Protected |

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.emails.otpInbox(user?.id)` | `useEmails.js` |
| `QUERY_KEYS.listings.drafts(user?.id)` | `useListingPaymentFlow.js` |
| `QUERY_KEYS.payments.list(userId, currentPage, pageSize, filters)` | `queries.js` |
| `QUERY_KEYS.payments.listingFeeQuote(user?.id)` | `queries.js` |
| `QUERY_KEYS.payments.statistics(user?.id, providerName)` | `queries.js` |

| Invalidated / updated key | By |
|---|---|
| `QUERY_KEYS.emails.otpInbox(user?.id)` | `useEmails.js` |
| `QUERY_KEYS.ewallet.all` | `useListingPaymentFlow.js` |
| `QUERY_KEYS.listings.all` | `useListingPaymentFlow.js` |
| `QUERY_KEYS.payments.all` | `useListingPaymentFlow.js` |

## 3. Form & Security Invariants

### Exclusive eWallet Payment Method
- `EWALLET` is the only payment method for listing fees, purchases and escrow payouts; the frontend never handles card numbers.
- Amounts, fee coverage and statistics come from the backend: the pay button reads `sufficientBalance` from `useListingFeeQuoteQuery`, the stat cards read `PaymentStatisticsDto` fields, and ledger rows are shown as `PaymentDto` sends them. Search, direction and type filters run on the backend.

### Two-Factor OTP Verification Protocol
- Any listing fee payment or wallet withdrawal must execute 2FA:
  1. Calls `orderService.initiatePaymentVerification({ transactionType })`, which returns the backend `expiresAt`.
  2. `PaymentVerificationModal` counts down to that `expiresAt` (`useOtpValidityCountdown`); the TTL is never hardcoded.
  3. `OtpDigitInputGroup` auto-focuses the first digit and auto-advances on keystroke.
  4. `OtpSuggestionBanner` detects newly arrived OTP codes via in-app email polling and offers a one-click "Fill Code" action.
  5. The 6-digit code is submitted with the payment payload (`verificationCode`).

- **Receipt (`PaymentReceiptModal`):** seller-side sale rows show sale amount, commission (with rate), shipping deduction and net payout from `sellerBreakdown`; other rows show the single amount.
