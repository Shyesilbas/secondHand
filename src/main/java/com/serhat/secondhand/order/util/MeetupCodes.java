package com.serhat.secondhand.order.util;

import com.serhat.secondhand.core.util.Hashing;
import com.serhat.secondhand.order.entity.Order;

import java.security.SecureRandom;
import java.time.LocalDateTime;

/** Rules of the six-digit handover code a buyer shows the seller at a safe meetup. */
public final class MeetupCodes {

    private static final SecureRandom RANDOM = new SecureRandom();

    private MeetupCodes() {
    }

    /** Gives the order a new code; used attempts and a running lock end with the old one. */
    public static void issue(Order order) {
        String code = String.format("%06d", RANDOM.nextInt(1000000));
        order.setMeetupVerificationCode(code);
        order.setMeetupVerificationCodeHash(Hashing.sha256Hex(code));
        order.setVerificationAttempts(0);
        order.setVerificationLockedUntil(null);
        order.setMeetupVerificationCodeGeneratedAt(LocalDateTime.now());
    }

    public static boolean isExpired(Order order) {
        LocalDateTime generatedAt = order.getMeetupVerificationCodeGeneratedAt();
        return generatedAt != null
                && generatedAt.isBefore(LocalDateTime.now().minusMinutes(OrderBusinessConstants.MEETUP_CODE_TTL_MINUTES));
    }

    /** True while the last code is too new to be replaced. */
    public static boolean isJustIssued(Order order) {
        LocalDateTime generatedAt = order.getMeetupVerificationCodeGeneratedAt();
        return generatedAt != null && generatedAt.isAfter(
                LocalDateTime.now().minusSeconds(OrderBusinessConstants.MEETUP_CODE_RENEWAL_WAIT_SECONDS));
    }

    public static boolean matches(Order order, String code) {
        return code != null && Hashing.sha256Hex(code).equals(order.getMeetupVerificationCodeHash());
    }
}
