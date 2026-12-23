# eWallet UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`ewallet`](../../../src/main/java/com/serhat/secondhand/ewallet/README.md)
> - **Architecture Deep Dive:** [`docs/escrow-lifecycle-and-state-machine.md`](../../../docs/escrow-lifecycle-and-state-machine.md)

## 1. Scope
Wallet data and actions. The wallet screen itself is `PaymentMethodsPage` in [`payments`](../payments/README.md) (`/ewallet` and `/payment-methods`).

- `useEWallet`: balance, limits, deposit, withdraw and spending warning limit, each with its notification.
- `ewalletService.js`: REST client; `deposit` and `withdraw` require an `idempotencyKey` from the caller, sent as the `Idempotency-Key` header.

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.ewallet.byUser(user?.id)` | `useEWallet.js` |

| Invalidated / updated key | By |
|---|---|
| `QUERY_KEYS.ewallet.all` | `useEWallet.js` |

## 3. Module Rules
1. **Balance:** checkout compares the wallet balance with the backend total before the code is requested; the backend checks again.
2. **Monthly spending warning:** `CheckoutPaymentStep` calls `ewalletService.checkSpendingWarning` before sending the code. Above `spendingWarningLimit` it shows an inline warning the buyer has to confirm; it never blocks the payment.
3. **No wallet yet:** a 404 on the balance means the user has no wallet; it is not retried.
