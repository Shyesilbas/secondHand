# Showcase Domain

Manages paid homepage/discovery listing promotions ("vitrin", `showcases` table), membership slot quotas (`PlanValidator`), synchronous fee capture via `PaymentProcessor`, and scheduled expiration (`ShowcaseScheduler`).

> [!NOTE]
> **Related Documentation & Runbooks:**
> - **Architecture Deep Dive:** [`docs/social-proof-and-urgency-metrics-architecture.md`](/docs/social-proof-and-urgency-metrics-architecture.md)
> - **Frontend Module:** [`secondhand-frontend/src/showcase/README.md`](/secondhand-frontend/src/showcase/README.md)
> - **Key Entry Points:** [`ShowcaseController`](api/ShowcaseController.java) · [`ShowcaseService`](application/ShowcaseService.java) · [`ShowcaseService`](application/ShowcaseService.java) · [`ShowcaseValidator`](validator/ShowcaseValidator.java) · [`ShowcaseScheduler`](ShowcaseScheduler.java) · [`ShowcasePricingCalculator`](application/ShowcasePricingCalculator.java) · [`ShowcaseMapper`](ShowcaseMapper.java)

## Business Rules & Invariants
- **Plan Slot Quota & Validation (`ShowcaseValidator`, `PlanValidator`):** Promotion `days` must be `1..app.showcase.max-days` (default 30, `INVALID_DAYS_COUNT`), and `countActiveByUserId` must stay below the seller's `MembershipPlan.getMaxShowcaseSlots` (`FREE` 1, `PREMIUM` 4; `PlanValidator.checkShowcaseSlot`, `SHOWCASE_SLOT_LIMIT_EXCEEDED`). `createShowcase` charges nothing unless the listing belongs to the caller (`ListingErrorCodes.NOT_LISTING_OWNER`) and has no active showcase (`existsByListingIdAndEndDateAfter`, `ALREADY_IN_SHOWCASE`; `ShowcaseValidator.validateCanShowcase`).
- **Synchronous Fee Capture:** `ShowcasePricingCalculator` is the only price source (daily cost plus rounded tax, times `days`); the charge, the quotes and the OTP e-mail all use it. `ShowcaseService` charges via `PaymentProcessor` before persisting the `Showcase` row in `ShowcaseStatus.ACTIVE`.
- **Repeated requests:** create and extend first look up the `idempotencyKey` (`PaymentProcessor.findCompletedPayment`). A key that was already paid for the same listing and amount returns the earlier result without a charge or extra days; any other use of it is `IDEMPOTENCY_KEY_CONFLICT`.
- **Change rule:** `ShowcasePricingCalculator` depends on configuration only; `PaymentVerificationMessageBuilder` uses it, so giving it payment dependencies creates a bean cycle.
- **Extensions, Early Cancellation & Expiration:**
  - `extend`: verifies showcase ownership (`ListingErrorCodes.NOT_LISTING_OWNER`) and `ACTIVE` status (`SHOWCASE_NOT_ACTIVE`), locks the row (`findByIdWithLock`), charges incremental days and extends `endDate`.
  - `cancel`: marks the row `ShowcaseStatus.CANCELLED` (no automated refund).
  - `ShowcaseScheduler` (`showcaseConfig.scheduler.expireCron`): bulk-transitions overdue `ACTIVE` rows (`endDate <= now`) to `EXPIRED`.
- **Change rule:** Expiration scheduler uses `saveAll`; `ShowcaseMapper` enriches in batches; `/active` stays paginated.

## Redis
- `showcase:active:public` (Spring cache) — shared `/active` page for guests; evicted by create, extend, cancel and expiration.

## API (`ShowcaseController`, `/api/v1/showcases`)
- `POST /` — create a showcase for one listing (`ShowcaseDto`). There is no batch endpoint; a bulk purchase needs one payment, a server-side discount and all-or-nothing rollback before it is added.
- `GET /active` & `GET /my` — paginated homepage showcase feed and current seller's showcases.
- `POST /{id}/extend` & `POST /{id}/cancel` — extend duration or cancel early.
- `GET /quotes?days=` — server-priced cost, tax and eWallet balance check per requested duration (`ShowcaseQuoteDto` list).
