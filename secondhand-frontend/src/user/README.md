# User & Account Hub UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`user`](../../../src/main/java/com/serhat/secondhand/user/README.md)
> - **Architecture Deep Dive:** [`docs/auth-jwt-and-security-architecture.md`](../../../docs/auth-jwt-and-security-architecture.md)
> - **Architecture Deep Dive:** [`docs/multi-tier-redis-caching-and-invalidation.md`](../../../docs/multi-tier-redis-caching-and-invalidation.md)

Account hub, own profile, addresses, blocked users and public seller profiles.

## 1. Route Map

| Path | Page | Access |
|---|---|---|
| `/dashboard` | `AccountHubPage` | Protected |
| `/profile` | `ProfilePage` (`?tab=` personal, addresses, security, blocked) | Protected |
| `/users/:userId` | `UserProfilePage` | Protected |

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.addresses.byUser(user?.id)` | `useAddresses.js` |
| `QUERY_KEYS.listings.byUser(userId, page, size)` | `useUserListings.js` |
| `QUERY_KEYS.listings.mine(userId, { page: 0, size: LISTING_COUNT, listingType: null, title: null, status: null })` | `AccountHubListings.jsx` |
| `QUERY_KEYS.offers.made(PAGE, PAGE_SIZE)`, `QUERY_KEYS.offers.received(PAGE, PAGE_SIZE)` | `useAccountTasks.js` |
| `QUERY_KEYS.reviews.receivedAll(profileUserId)` | `UserReviews.jsx` |
| `QUERY_KEYS.users.blockStatus(userId)` | `useBlocking.js` |
| `QUERY_KEYS.users.blocked` | `useBlocking.js` |
| `QUERY_KEYS.users.greatSellerStatus(userId)` | `useGreatSellerStatus.js` |
| `QUERY_KEYS.users.profile(userId)` | `UserProfilePage.jsx` |
| `QUERY_KEYS.users.settings` | `useBlocking.js` |

| Invalidated / updated key | By |
|---|---|
| `QUERY_KEYS.addresses.all` | `ProfilePage.jsx`, `useAddresses.js` |
| `QUERY_KEYS.chat.all` | `useBlocking.js` |
| `QUERY_KEYS.listings.all` | `useBlocking.js` |
| `QUERY_KEYS.showcases.all` | `useBlocking.js` |
| `QUERY_KEYS.users.all` | `useBlocking.js` |
| `QUERY_KEYS.users.blockStatus(userId)` | `useBlocking.js` |
| `QUERY_KEYS.users.settings` | `useBlocking.js` |

## 3. Module Rules
- **Account hub:** what waits for the user first (`AccountHubTasks`), then the wallet, the newest listings, one membership line and `AccountHubDirectory`, the always open link list from `accountHubSections.js`. The hub has no sidebar.
- **Tasks:** `useAccountTasks` collects them from the caches of the pages they belong to: pending orders of both sides (`usePendingOrders`), accepted offers to pay and received offers to answer. Only the first page of offers is read.
- **Own profile:** `ProfilePage` lists its sections beside the content (a scrolling row on small screens); each one is a `?tab=` link.
- **Public profile:** name, rating, followers and member date share one line without a card. Report and block are in the "more" menu; `GreatSellerProgress` shows only to the owner.
- **Phone:** `usePhoneUpdate` sends an 11-digit number with the current password (`PUT /v1/users/phone`) and updates the session user.
- **Addresses:** `AddressForm` requires street, postal code and country; city, district and neighborhood come from `useLocationOptions`. Every change invalidates the address list that checkout also reads.
- **Badges:** `userBadgesService` answers all header counts in one request; read them through `useBadgeCounts`.
- **Blocking** a user hides the chat between both sides; the list is on the profile page.
