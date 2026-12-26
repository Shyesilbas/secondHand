# Forum Domain

Powers community discussion threads (`forum_thread` in categories `SUGGESTIONS` and `COMPLAINTS`), replies (`forum_comment`), author privacy modes (`ForumAuthorVisibility`), keyword tag extraction (`KeywordEngine`), and atomic `LIKE`/`DISLIKE` reaction toggling.

> [!NOTE]
> **Related Documentation & Runbooks:**
> - **Frontend Module:** [`secondhand-frontend/src/forum/README.md`](/secondhand-frontend/src/forum/README.md)
> - **Key Entry Points:** [`ForumController`](api/ForumController.java) · [`ForumService`](application/ForumService.java) · [`ForumValidator`](validator/ForumValidator.java) · [`KeywordEngine`](application/KeywordEngine.java) · [`ForumThreadMapper`](mapper/ForumThreadMapper.java) · [`ForumCommentMapper`](mapper/ForumCommentMapper.java)

## Business Rules & Invariants
- **Thread Lifecycle & Ownership (`ForumThreadStatus`, `ForumErrorCodes`):** Threads progress across `OPEN`, `IN_PROGRESS`, and `RESOLVED`. Only the author may edit, change the status of or delete a thread (`ForumValidator.requireOwner`, `FORBIDDEN`); there is no admin override. `KeywordEngine` extracts normalized search tags from the title and description on create and on edit.
- **Author Privacy (`ForumAuthorVisibility`):** Authors select `ANONYMOUS` (name masked, and `userId` is `null` for everyone but the author: `ForumAuthorVisibility.authorIdFor`), `DISPLAY_NAME`, or `FULL_NAME` per thread or comment.
- **Single-Reaction Toggle & Swap State Machine:** Enforced by `UNIQUE (thread_id, user_id)` on `forum_thread_reaction` and `UNIQUE (comment_id, user_id)` on `forum_comment_reaction`:
  - Sending the same `ForumReactionType` (`LIKE` or `DISLIKE`) deletes the reaction and decrements its counter.
  - Sending the opposite reaction swaps the `reaction` column, decrements the old counter, and increments the new counter in one transaction.

## API (`ForumController`, `/api/v1/forums/threads`)
The three `GET` routes are `@PublicEndpoint`; `viewerReaction` is `null` for a guest. Everything else needs a signed-in user.
- `GET /` & `GET /{thread-id}` — paginated thread search (filter by `category`, `status`, `q`, `sort`) and thread detail (`ForumThreadDto`).
- `POST /` · `PATCH /{thread-id}` · `PATCH /{thread-id}/status` · `DELETE /{thread-id}` — create, edit, change status, or delete a thread.
- `POST /{thread-id}/reaction` — add, swap, or toggle off a thread reaction.
- `GET /{thread-id}/comments` & `POST /{thread-id}/comments` — list or add thread comments (`ForumCommentDto`).
- `POST /{thread-id}/comments/{comment-id}/reaction` — add, swap, or toggle off a comment reaction.
