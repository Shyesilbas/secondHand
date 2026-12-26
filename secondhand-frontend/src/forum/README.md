# Forum UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`forum`](../../../src/main/java/com/serhat/secondhand/forum/README.md)
> - **Architecture Deep Dive:** [`docs/social-proof-and-urgency-metrics-architecture.md`](../../../docs/social-proof-and-urgency-metrics-architecture.md)

Community threads with comments, reactions and author visibility.

## 1. Route Map & Entry Points

| Path | Page | Access |
|---|---|---|
| `/forum` | `ForumPage` | Public |

| Embedded entry | Where |
|---|---|
| `ThreadComposerModal` | New thread: category, title, description, visibility. |
| `ForumVisibilitySettingsModal` | Default visibility for threads and comments, kept in `STORAGE_KEYS.FORUM_THREAD_VISIBILITY` and `FORUM_COMMENT_VISIBILITY`. |

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.forum.comments(threadId)` | `useForumThread.js` |
| `QUERY_KEYS.forum.thread(threadId)` | `useForumThread.js` |
| `QUERY_KEYS.forum.threadList(category, sort, search)` | `useForumThreads.js` |

| Invalidated / updated key | By |
|---|---|
| `QUERY_KEYS.forum.all` | `useForumThreads.js` |
| `QUERY_KEYS.forum.comments(commentThreadId)` | `useForumThread.js` |
| `QUERY_KEYS.forum.comments(threadId)` | `useForumThread.js` |
| `QUERY_KEYS.forum.threads` | `useForumThreads.js` |

## 3. Module Rules
- **Layout:** the thread list and the open thread stand side by side on wide screens, where the first thread opens by itself; on small screens the open thread replaces the list, with a link back.
- **Guests** can read threads and comments. Voting, commenting and opening a thread ask them to sign in (`useLoginPrompt`).
- **Liked filter** (`FORUM_LIKED_FILTER`) works on the threads loaded so far, so its list also offers "load more".
- **Filters:** category, sort and search are part of the thread list key; values live in `forumConstants.js`.
- **One request at a time:** `runExclusive` in `useForumThreads` drops a second click on the same action while the first is running.
- **Reactions** are `LIKE`, `DISLIKE` or none; clicking the active one clears it. Thread reactions show at once and roll back on error.
- **Anonymity:** with `ANONYMOUS` the backend sends no author identity; the UI only shows what it gets.
- **Limits in the composer:** title 5 to 150 characters, description 10 to 4,000; comments 1 to 4,000. The backend validates again.
