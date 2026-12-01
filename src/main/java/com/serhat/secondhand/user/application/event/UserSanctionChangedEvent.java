package com.serhat.secondhand.user.application.event;

import java.util.UUID;

/**
 * Published inside the transaction that applies, changes, lifts or expires a sanction. The listener
 * emails and notifies the user after commit when {@code notifyUser} is set; a complaint decision or an
 * appeal outcome has its own emails, so those paths publish with {@code notifyUser = false}.
 */
public record UserSanctionChangedEvent(UUID sanctionId, Long userId, Change change, boolean notifyUser) {

    public enum Change {
        APPLIED,
        UPDATED,
        LIFTED,
        EXPIRED
    }
}
