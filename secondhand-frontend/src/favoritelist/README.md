# Favorite List UI Module

Custom user-curated listing folders, public collection sharing, multi-list bookmarking, and social list appreciation.

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`favoritelist`](../../../src/main/java/com/serhat/secondhand/favoritelist/README.md)
> - **Architecture Deep Dive:** [`docs/social-proof-and-urgency-metrics-architecture.md`](../../../docs/social-proof-and-urgency-metrics-architecture.md)

## 1. Scope

Named listing collections: create, edit, delete, public or private, share link, likes.

## 2. Route Map & Entry Points

| Path | Page | Access |
|---|---|---|
| `/lists/:listId` | `FavoriteListDetailPage` | Public |
| `/my-lists` | redirects to `/favorites?tab=lists` | Protected |

| Embedded entry | Where |
|---|---|
| `FavoriteListModal` | Create or update dialog for list title, description, and privacy toggle (`isPublic`). |
| `AddToListModal` | Triggered via `AddToListButton` in the listing page's action row to manage list memberships. |

## 3. Component Rules

- **Multi-Membership Invariant:** A listing can belong to multiple favorite lists at the same time. The `AddToListModal` checks existing associations using `useListsContainingListing`.
- **Privacy Enforcement:** Private lists are only accessible by the list owner; unauthorized access attempts on `FavoriteListDetailPage` render the not found error state.
- **One look:** `FavoriteListCard` and the items of `FavoriteListDetailPage` follow `ListingCard`: photo, then text, no box. A listing that is no longer active is dimmed and labelled.
- **Writes:** every mutation goes through `useListMutation`, which refreshes all of `QUERY_KEYS.favoriteLists.all` and shows the error. `useConfirmDeleteList` asks before deleting.
- **Copy Link Feedback:** Public list sharing copies the canonical URL to the system clipboard and triggers a success notification.

## 4. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.favoriteLists.containing(listingId)` | `useFavoriteLists.js` |
| `QUERY_KEYS.favoriteLists.detail(listId)` | `useFavoriteLists.js` |
| `QUERY_KEYS.favoriteLists.minePage(user?.id, page, size)` | `useFavoriteLists.js` |
| `QUERY_KEYS.favoriteLists.ofUserPage(userId, isOwnProfile, page, size)` | `useFavoriteLists.js` |

| Invalidated / updated key | By |
|---|---|
| `QUERY_KEYS.favoriteLists.all` | `useFavoriteLists.js` |

## 5. Form & Data Validation Rules

Constraints enforced by `FAVORITE_LIST_MODAL_LIMITS`:
- **List Name:** Mandatory non-empty string, maximum 100 characters (`NAME_MAX`). Trimmed on submission.
- **Description:** Optional string, maximum 500 characters (`DESCRIPTION_MAX`).
