package com.serhat.secondhand.user.domain.entity.enums;

/** Why a sanction was applied; the label is shown to the user in the banner and the emails. */
public enum SanctionReasonCategory {
    HARASSMENT,
    FRAUD_RISK,
    OFF_PLATFORM_TRADING,
    PROHIBITED_LISTING,
    PAYMENT_ABUSE,
    SPAM,
    COMPLAINT_DECISION,
    POLICY_VIOLATION,
    OTHER
}
