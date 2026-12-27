# Complaint Domain

User-to-user complaints (`complaints` table), optionally about a listing or a chat message, reviewed by Aura (Gemini) after a cooling-off delay, closed with a sanction ladder step and open to one appeal.

> [!NOTE]
> **Related Documentation:**
> - **Architecture Deep Dive:** [`docs/aura-trust-safety-and-complaint-moderation.md`](/docs/aura-trust-safety-and-complaint-moderation.md) · [`docs/chat-moderation-user-blocking-and-messaging-settings.md`](/docs/chat-moderation-user-blocking-and-messaging-settings.md)
> - **Frontend Module:** [`secondhand-frontend/src/complaint/README.md`](/secondhand-frontend/src/complaint/README.md)
> - **Key Entry Points:** [`ComplaintService`](application/ComplaintService.java) · [`ComplaintValidator`](validator/ComplaintValidator.java) · [`ComplaintReviewWorker`](queue/ComplaintReviewWorker.java) · [`AuraComplaintReviewHandler`](review/AuraComplaintReviewHandler.java) · [`AuraAppealReviewHandler`](review/AuraAppealReviewHandler.java) · [`SanctionPolicy`](review/SanctionPolicy.java) · [`SanctionExecutor`](review/SanctionExecutor.java)

## Business Rules & Invariants
- **Intake:** no self-complaints; one open (`ComplaintValidator.ACTIVE_STATUSES`) complaint per pair; a listing must belong to the reported user; a `reportedMessageId` needs a shared `chatRoomId` and must come from the reported user; evidence images limited by `app.moderation.max-evidence-images` and `evidence-image-host`.
- **Daily quota:** `daily-complaint-limit` per `daily-limit-window`, taken after validation; Redis down fails closed (`COMPLAINT_RATE_LIMIT_UNAVAILABLE`).
- **Review flow:** claim `PENDING -> INVESTIGATING`, build context (ids only, transcript, brigade signals, user text escaped inside `<untrusted_evidence>`), download images (`EvidenceImageLoader`, evidence host only, no redirects), call Gemini outside any transaction, parse strictly, apply in a second transaction. Any failure releases the claim; the worker retries.
- **Sanction ladder (`SanctionPolicy`):** escalation first, then the `min-confidence` cap (never above `WARNING`). Warnings decay after `strike-decay`.
- **Bad faith:** only a dismissed complaint with `badFaithReport` and `bad-faith-min-confidence` bans the complainer: first time `TEMP_BAN_7_DAYS`, repeat or `coordinatedAttackSuspected` `PERM_BAN`. Brigade signals cover `brigade-window`: other complainers, new accounts, shared last-login IP, sample texts (counts only, never ids or IPs).
- **Effects (`SanctionExecutor`):** `WARNING` counts a strike; `LISTING_SUSPENDED` deactivates that listing; a temp ban creates a `COMPLAINT` sanction record (all actions, `temp-ban-duration`) and a perm ban an account-block record through `UserSanctionService`, both linked by `complaint_id`; bans take down active listings and publish `UserBannedEvent` (the order module cancels unshipped orders); perm ban also revokes sessions. Fees are not refunded.
- **Appeals:** the reported user, once, within `appeal-window`, for `PenaltyAction.isAppealable()` steps. Pending appeals stay in the admin queue for `appeal-admin-review-window` (default `2h`, tracked in Redis `RedisKeys.COMPLAINT_APPEAL_QUEUE`); if an admin resolves the appeal first (`AdminModerationController`), it is removed from Redis. Unreviewed appeals fall back to Aura AI after the 2-hour window expires. Only a confident approval reverses (`SanctionExecutor.reverse`): one warning back, or this complaint's sanction lifted (`UserSanctionService.liftForComplaint`; other running sanctions keep their own end); listings stay inactive. Approved appeals stop counting toward escalation.
- **Change rule:** listing descriptions are not edited with a suspension note; bad-faith complainers cannot appeal.
- **Notifications:** emails (`ComplaintEmailListener`) and bell notifications (`ComplaintNotificationListener`) after commit.

## Redis Queue & Worker
- `ComplaintReviewQueue` (`RedisKeys.COMPLAINT_QUEUE`, `COMPLAINT_APPEAL_QUEUE`), filled after commit by `ComplaintQueueListener`; `ComplaintQueueRecovery` releases stale claims, re-queues `PENDING` complaints and appeals on startup (ZADD NX), and triggers an initial worker batch.
- `ComplaintReviewWorker` (`app.moderation.worker.*`) runs on `moderationExecutor` under `ComplaintWorkerLock`: up to `batch-size` complaints, then appeals; failures move back by `retry-delay`.

## API
- `POST /api/v1/complaints` (`ComplaintController`) — submit (`ComplaintRequest`).
- `POST /api/v1/complaints/{complaintId}/appeal` — appeal (`AppealRequest`, returns `ReceivedComplaintDto`).
- `GET /api/v1/users/me/complaints` (`UserComplaintController`) — filed by the current user (`ComplaintDto`).
- `GET /api/v1/users/me/complaints/received` — against the current user (`ReceivedComplaintDto`: no complainer identity, description, evidence or AI internals).
