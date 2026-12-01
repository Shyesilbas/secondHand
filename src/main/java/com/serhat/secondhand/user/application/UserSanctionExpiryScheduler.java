package com.serhat.secondhand.user.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/**
 * Closes sanctions whose end has passed. Enforcement already stops at the end (it compares
 * {@code endsAt}); this run rebuilds the snapshot on {@code users}, unblocks a temporary account block
 * and sends the "restriction ended" email.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class UserSanctionExpiryScheduler {

    private final UserSanctionService userSanctionService;

    @Scheduled(fixedDelayString = "${app.moderation.sanction-expiry-interval:PT1M}")
    @SchedulerLock(name = "userSanctionExpiry", lockAtMostFor = "PT50S", lockAtLeastFor = "PT10S")
    public void expireDue() {
        try {
            userSanctionService.expireDue(LocalDateTime.now());
        } catch (Exception e) {
            log.error("Sanction expiry run failed", e);
        }
    }
}
