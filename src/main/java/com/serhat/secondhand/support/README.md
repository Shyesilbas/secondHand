# Support Domain

Help requests ("Yardım iste") that users raise from an order or a payment record. The admin side (routing, answer, task) lives in the admin module.

> [!NOTE]
> **Related Documentation & Modules:**
> - **Admin side:** [`admin/README.md`](../admin/README.md) · [`docs/admin-panel-identity-and-task-management.md`](/docs/admin-panel-identity-and-task-management.md)
> - **Frontend Module:** [`secondhand-frontend/src/support/README.md`](/secondhand-frontend/src/support/README.md)
> - **Key Entry Points:** [`SupportRequestController`](api/SupportRequestController.java) · [`SupportRequestService`](application/SupportRequestService.java) · [`SupportRequestValidator`](validator/SupportRequestValidator.java) · [`AdminSupportService`](../admin/application/AdminSupportService.java)

## Business Rules & Invariants
- **Storage (`V68__admin_availability_assignment_and_support_requests.sql`):** `support_requests` (`SUP-YYYY-NNNN` from `support_request_no_seq`) with `subject_type` `ORDER`, `PAYMENT` or `SANCTION` (V69), optional `order_id` / `payment_id` / `sanction_id`, `category`, `message`, `status`, `assigned_admin_id`, `admin_response`; selected lines in `support_request_items`.
- **Lifecycle:** `OPEN` (created, task routed) -> `IN_PROGRESS` (an admin claimed the task) -> `RESOLVED` (admin answered). Only `AdminSupportService.resolve` sets `RESOLVED`; it closes the `SUPPORT_REQUEST` task and notifies the user (`SUPPORT_REQUEST_RESOLVED`, action URL `/support-requests`).
- **Who may ask:** an order's buyer may reference any of its lines; a seller only the lines they sold. A payment belongs to its sender or receiver and resolves its order through `Payment.orderId` (the order's external id).
- **Line selection:** explicit selection must stay inside the allowed lines (`SUPPORT_ITEM_NOT_IN_ORDER`). With none, the payment's own line or the only allowed line is used. A multi-line order request must name its lines (`SUPPORT_ITEMS_REQUIRED`); a payment request may stay about the payment as a whole. A payment with no order takes no lines (`SUPPORT_ITEMS_NOT_ALLOWED`).
- **Sanction appeals (`SANCTION`):** the owner of a running `ADMIN` or `LEGACY` sanction may appeal it once at a time (category `SANCTION_APPEAL`, no lines); complaint sanctions are appealed on the complaint (`SUPPORT_SANCTION_NOT_APPEALABLE`, `SUPPORT_SANCTION_NOT_FOUND`). The admin lifts or keeps the sanction from the request page, then answers it.
- **One open request per user and record:** `SUPPORT_REQUEST_ALREADY_OPEN` (409) while an `OPEN` or `IN_PROGRESS` request exists for the same order, payment or sanction. The validator checks first; the partial unique indexes of `V71__unique_open_tasks_and_support_requests.sql` (`uq_support_requests_open_order` / `_payment` / `_sanction`) settle concurrent submits, and `SupportRequestService` maps the violation to the same code.
- **Answering is atomic:** `AdminSupportService.resolve` closes the request with `SupportRequestRepository.resolveIfOpen` (update only while unresolved), so of two admins answering at once the second gets `SUPPORT_REQUEST_ALREADY_RESOLVED` instead of overwriting the answer.
- **Handler follows the task:** reassigning a claimed request's task moves `assigned_admin_id` to the new admin (`SupportRequestRepository.reassignHandler`, only while `IN_PROGRESS`).
- **Missed response window:** an unanswered request past its task's due time is escalated by the admin module (task priority `URGENT`, unclaimed task back to the pool); see the [admin hub](../admin/README.md).
- **Task creation:** `SupportRequestSubmittedEvent` (after commit) opens the admin task with due time `created_at + app.admin.assignment.support-response-window`; `AdminSupportService.reconcileMissingTasks` (`app.admin.assignment.support-reconcile-interval`) opens any task that failed to appear, each in its own transaction so one failing row does not stop the rest (labels include sanction appeals, which have no order or payment).
- **Error codes:** `SupportErrorCodes`.

## API (`SupportRequestController`, `/api/v1/support-requests`)
- `POST /` — create (`CreateSupportRequestRequest`: `subjectType`, `orderId`, `paymentId` or `sanctionId`, `orderItemIds`, `category`, `message` 10..2000) -> `SupportRequestDto`.
- `GET /me` — the caller's requests, newest first (`orderId`, `paymentId`, `sanctionId`, `page`, `size`).
