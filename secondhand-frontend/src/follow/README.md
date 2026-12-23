# Follow UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`follow`](../../../src/main/java/com/serhat/secondhand/follow/README.md)
> - **Architecture Deep Dive:** [`docs/email-architecture-and-event-driven-dispatch.md`](../../../docs/email-architecture-and-event-driven-dispatch.md)

Following sellers, follower lists and new-listing notifications.

## 1. Entry Points

No own route.

| Embedded entry | Where |
|---|---|
| `FollowButton` | `UserProfileHeader`, `ListingSellerCard`. |
| `FollowStats` | Follower and following counts in `UserProfileHeader`. |
| `FollowListModal` | Follower and following tabs, opened from `FollowStats`. |

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.follow.followers(String(userId))` | `FollowListModal.jsx` |
| `QUERY_KEYS.follow.following(String(userId))` | `FollowListModal.jsx` |
| `QUERY_KEYS.follow.stats(normalizedUserId)` | `useFollow.js` |

| Invalidated / updated key | By |
|---|---|
| `QUERY_KEYS.follow.all` | `useFollow.js` |
| `QUERY_KEYS.follow.stats(normalizedUserId)` | `useFollow.js` |

## 3. Module Rules
- **Visibility:** `FollowButton` renders nothing for guests and on the user's own profile (`canFollow` in `useFollow`).
- **Menu:** once following, the button opens a menu to turn new-listing notifications on or off (`PATCH /v1/follows/{userId}/notifications`) or to unfollow.
- **Lists** load 20 rows per page.
