package com.serhat.secondhand.support.application.event;

/** Published when an admin answers a request; the user gets an in-app notification after commit. */
public record SupportRequestResolvedEvent(
        Long requestId,
        String requestNo,
        Long userId
) {
}
