# Agreements Domain

Manages versioned legal agreements (`agreements`, `user_agreements`, `agreement_requirements`, `agreement_update_events`), group-based mandatory consent checks (`AgreementGroup`: `REGISTER`, `ONLINE_PAYMENT`), and version-bump emails (`AgreementUpdateWatcher`).

> [!NOTE]
> **Related Documentation & Runbooks:**
> - **Frontend Module:** [`secondhand-frontend/src/agreements/README.md`](/secondhand-frontend/src/agreements/README.md)
> - **Key Entry Points:** [`AgreementController`](api/AgreementController.java) · [`AgreementService`](application/AgreementService.java) · [`UserAgreementService`](application/UserAgreementService.java) · [`AgreementRequirementService`](application/AgreementRequirementService.java) · [`AgreementUpdateWatcher`](application/AgreementUpdateWatcher.java) · [`AgreementEmailNotificationService`](application/AgreementEmailNotificationService.java)

## Business Rules & Invariants
- **One row per type, versioned in place (`AgreementService`):** `AgreementType` is `TERMS_OF_SERVICE`, `PRIVACY_POLICY`, `KVKK`, `DISTANCE_SELLING`, `PAYMENT_TERMS`. Each type has one `agreements` row; it starts at version `1.0.0`. The application has no endpoint that edits the text: change `content` and `version` in the row itself (a migration), then `AgreementUpdateWatcher` announces the new version. Default content comes from `AgreementConfig`.
- **Latest-version check (`UserAgreementService.hasUserAcceptedAgreement`):** `user_agreements` keeps one row per user and agreement; accepting again overwrites `acceptedVersion`. A user is compliant only when `acceptedVersion` equals the current `version`; the check also refreshes `isAcceptedTheLastVersion`.
- **Group requirements (`AgreementRequirementService`):** `agreement_requirements` rows (`group_code`, `agreement_type`, unique together) are seeded from `AgreementGroup`: `REGISTER` = terms, privacy, KVKK; `ONLINE_PAYMENT` = distance selling, payment terms. `RegistrationValidator` / `OAuthService` require every `REGISTER` id (`AGREEMENTS_NOT_ACCEPTED`); `PaymentValidator.validatePaymentAgreements` requires every `ONLINE_PAYMENT` id (`AGREEMENTS_NOT_ACCEPTED`, `INVALID_AGREEMENT_COUNT`).
- **Version-bump emails (`AgreementUpdateWatcher`):** every `app.agreements.update-check-interval` (ShedLock `agreementUpdateWatcher`) each required type's current version is recorded once in `agreement_update_events` (unique `(agreement_type, version)`); a new row triggers `AgreementEmailNotificationService.notifyAllUsersAgreementPublished`, which pages through users and publishes mail events (`mail.dispatch.v1`). There is no in-app or WebSocket notification. Existing acceptances are never reset.
- **Change rule:** New agreement type: add it to `AgreementType`, its content to `AgreementConfig` and `AgreementService.getContentForType`, and to `AgreementGroup` when it is required.

## API (`AgreementController`, `/api/v1/agreements`)
- `GET /` · `GET /required?agreementGroup=` · `GET /{agreement-type}` (`@PublicEndpoint`) — active agreements, required agreements for a group, and single agreement text (`AgreementDto`).
- `POST /accept` — record user acceptance of a specific agreement version (`UserAgreementDto`).
- `GET /user/agreements` — the user's accepted agreements.
- Default agreements and requirements come from the `agreements` seed (`AgreementDataInitializer`, `APP_SEED=agreements`); there is no endpoint for it.
