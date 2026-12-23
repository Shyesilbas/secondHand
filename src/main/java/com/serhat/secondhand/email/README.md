# Email Domain

Renders the platform's Turkish Thymeleaf emails (`EmailTemplateService`) and delivers them to the recipient's in-app mailbox (`emails` table) via an asynchronous Kafka pipeline (`EmailKafkaProducer` -> `mail.dispatch.v1` -> `EmailKafkaConsumer`) with consumer deduplication and 30-day retention cleanup (`EmailPurgeScheduler`).

> [!NOTE]
> **Related Documentation & Runbooks:**
> - **Architecture Deep Dive:** [`docs/email-architecture-and-event-driven-dispatch.md`](/docs/email-architecture-and-event-driven-dispatch.md) (Kafka pipeline, where each mail text lives, adding an email)
> - **Frontend Module:** [`secondhand-frontend/src/emails/README.md`](/secondhand-frontend/src/emails/README.md) · [`secondhand-frontend/src/inbox/README.md`](/secondhand-frontend/src/inbox/README.md)
> - **Key Entry Points:** [`EmailController`](api/EmailController.java) · [`EmailService`](application/EmailService.java) · [`EmailTemplate`](application/EmailTemplate.java) · [`EmailTexts`](application/EmailTexts.java) · [`EmailTemplateService`](application/EmailTemplateService.java) · [`EmailKafkaProducer`](application/kafka/EmailKafkaProducer.java) · [`EmailKafkaConsumer`](application/kafka/EmailKafkaConsumer.java) · [`EmailPurgeScheduler`](application/scheduler/EmailPurgeScheduler.java)

## Business Rules & Invariants
- **All mail content lives in `resources/templates/emails/`:** templates hold their own titles, sentences, buttons and links; `texts.properties` holds subjects, the wording of mails that share a template, receipt wording and enum labels. Java passes data only (`EmailEvent.of(EmailTemplate, recipient, data)`); never put a subject, sentence or link in a service. A missing subject or label throws.
- **Turkish only:** `EmailTexts.LOCALE` is fixed, so a request's `Accept-Language` never changes a mail. Amounts and dates go through `EmailFormats`.
- **In-App Mailbox Delivery:** Outbound emails persist into the `emails` table (`EmailStatus.SENT`, read via `/api/v1/emails/my-emails`) with no external SMTP dependency in dev/staging.
- **Direct Kafka Publish & Idempotent Consumer:** Domain modules publish `EmailEvent`s via `EmailEventPublisher` -> `EmailKafkaProducer` to `mail.dispatch.v1` (`MailDispatchKafkaEvent`, non-outbox exception documented in `transactional-outbox-and-redis-concurrency`). `EmailKafkaConsumer` deduplicates via `ProcessedKafkaEventRepository.insertIfNotExists("mail:dispatch:" + eventId, "mail-dispatch-consumers")`, renders the template, and persists via `EmailSender` (`Propagation.REQUIRES_NEW`).
- **Ownership, Soft Delete & 30-Day Retention:** Inbox queries and mutations filter strictly by `currentUser.getId()` and `currentUser.getEmail()`. `DELETE` endpoints soft-delete rows (`deleted_at = now()`), and `EmailPurgeScheduler` (`app.email.history.purge-cron`, default 02:00) hard-deletes rows older than `app.email.history.retention-days` (default 30, `deleteOldEmails`).

## Redis, Caching & Kafka
- Kafka topic: `mail.dispatch.v1` (`MailDispatchKafkaEvent`), consumer group `mail-dispatch-consumers`.
- `EmailTemplate.COMMISSION_ANNOUNCEMENT` is the one-time commission/shipping announcement queued by the core admin endpoint. The sale notification (`OrderEmailListener`) shows listed price, coupon share, commission and net payout.
- `EmailTemplate.SANCTION_*` and `ACCOUNT_BLOCKED` (`UserSanctionEmailData`, templates `moderation/sanction-*.html`) are sent by `UserSanctionNotificationListener` after an admin sanction change commits; they carry the sanction number, scope, end and the admin's user message, never the internal note. Complaint sanctions keep their own moderation emails.
- Unread counts feed `UserBadgeService`, which is not cached, so read and delete changes show up on the next badge fetch.

## API (`EmailController`, `/api/v1/emails`)
- `GET /my-emails` & `GET /my-emails/{email-type}` — paginated recipient inbox (optionally filtered by `EmailType`).
- `GET /unread-count` — count of unread emails (`readAt IS NULL`).
- `PATCH /{id}/read` & `PATCH /read-all` — mark one or all inbox emails as read.
- `DELETE /{email-id}` & `DELETE /` — soft-delete one or all inbox emails.
