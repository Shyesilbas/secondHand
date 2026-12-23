# Agreements UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`agreements`](../../../src/main/java/com/serhat/secondhand/agreements/README.md)
> - **Architecture Deep Dive:** [`docs/checkout-pipeline-and-distributed-transaction-flow.md`](../../../docs/checkout-pipeline-and-distributed-transaction-flow.md)

Legal texts (terms, privacy, KVKK, distance sales) and the user's acceptance per version.

## 1. Route Map & Entry Points

| Path | Page | Access |
|---|---|---|
| `/agreements` | `AgreementsPage` | Protected |
| `/agreements/all` | `AgreementsPage` | Protected |

| Embedded entry | Where |
|---|---|
| `AgreementModal` | Reader opened from every agreement link (footer, register, payment, showcase). |
| `AgreementsSection` | Checkbox list in `RegisterForm`, `OAuthCompletePage` and `PaymentAgreementsSection` (checkout, listing fee, showcase). |

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.agreements.list` | `useAgreements.js` |
| `QUERY_KEYS.agreements.ofUser(user?.id)` | `useAgreements.js` |
| `QUERY_KEYS.agreements.required(group)` | `useAgreements.js` |

## 3. Module Rules
- **Registration:** `useRegisterAgreements` loads the agreements of group `REGISTER`; they are shown on step 2 of the form and all must be checked.
- **Payment:** `PaymentAgreementsSection` reports the required agreements to its parent; the pay button stays disabled until all are accepted.
- **Versions:** the backend sets `isAcceptedTheLastVersion` to false after a new version; `AgreementsList` shows it as pending and accepts it through `agreementService.acceptAgreement`.
- **Content:** agreement HTML goes through `common/utils/sanitizeHtml.js` before rendering.
