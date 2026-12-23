package com.serhat.secondhand.email.application.event.model;

import com.serhat.secondhand.email.application.EmailFormats;

import java.time.LocalDateTime;
import java.util.Set;

/**
 * Where a login attempt or password change came from.
 *
 * @param deviceKnown false when the request had no user agent at all
 * @param browser     null when the user agent names no known browser
 */
public record SecurityAlertEmailData(
        String ipAddress,
        boolean localAddress,
        boolean deviceKnown,
        String browser,
        String operatingSystem,
        String occurredAt,
        boolean failedAttempt
) {

    private static final Set<String> LOOPBACK_ADDRESSES = Set.of("0:0:0:0:0:0:0:1", "127.0.0.1");

    public static SecurityAlertEmailData of(String ipAddress, String userAgent, LocalDateTime occurredAt,
                                            boolean failedAttempt) {
        boolean deviceKnown = userAgent != null && !userAgent.isBlank() && !"Unknown".equalsIgnoreCase(userAgent);
        return new SecurityAlertEmailData(
                ipAddress == null || ipAddress.isBlank() ? null : ipAddress,
                ipAddress != null && LOOPBACK_ADDRESSES.contains(ipAddress),
                deviceKnown,
                deviceKnown ? browser(userAgent) : null,
                deviceKnown ? operatingSystem(userAgent) : null,
                EmailFormats.longDateTime(occurredAt),
                failedAttempt);
    }

    /** iPhones also say "Mac OS X" and Android also says "Linux", so the mobile systems come first. */
    private static String operatingSystem(String userAgent) {
        if (userAgent.contains("iPhone") || userAgent.contains("iPad")) return "iOS";
        if (userAgent.contains("Android")) return "Android";
        if (userAgent.contains("Macintosh") || userAgent.contains("Mac OS X")) return "macOS";
        if (userAgent.contains("Windows")) return "Windows";
        if (userAgent.contains("Linux")) return "Linux";
        return null;
    }

    /** Edge and Opera also say "Chrome", and Chrome also says "Safari". */
    private static String browser(String userAgent) {
        if (userAgent.contains("Edg")) return "Microsoft Edge";
        if (userAgent.contains("OPR") || userAgent.contains("Opera")) return "Opera";
        if (userAgent.contains("Firefox")) return "Firefox";
        if (userAgent.contains("Chrome")) return "Google Chrome";
        if (userAgent.contains("Safari")) return "Safari";
        return null;
    }
}
