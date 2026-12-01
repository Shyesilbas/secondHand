package com.serhat.secondhand.user.domain.entity.enums;

/**
 * ACTIVE until its end passes (EXPIRED, set by the expiry scheduler) or an admin lifts it (LIFTED).
 * An admin account block starts as PENDING_APPROVAL and restricts nothing until a second admin
 * approves it (ACTIVE) or turns it down (REJECTED).
 */
public enum SanctionStatus {
    PENDING_APPROVAL,
    ACTIVE,
    EXPIRED,
    LIFTED,
    REJECTED;

    /** Statuses the user sees on their own restrictions page; a request still under review or turned down stays internal. */
    public boolean visibleToUser() {
        return this == ACTIVE || this == EXPIRED || this == LIFTED;
    }
}
