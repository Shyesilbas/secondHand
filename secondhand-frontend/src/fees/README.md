# Fees Module

Public page that explains platform costs: listing fee scope, commission tiers and the flat shipping fee. Data comes from the backend fee schedule, never from hard-coded numbers.

## 1. Route Map

| Path | Page | Access |
|---|---|---|
| `/fees` | `FeesPage` | Public |

Linked from the footer, the listing form note and announcement mails.

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.fees.schedule` | `useFeeSchedule.js` |

## 3. Module Rules
- **Content:** commission bands, listing fee scope, shipping fee, showcase, then explanations with worked examples computed from the bands. The shipping card also describes the free-shipping threshold when `freeShippingThreshold` is set.
- **Shared data:** checkout reads `useFeeSchedule` for the shipping line; amounts must match the backend `FeeScheduleService`.
