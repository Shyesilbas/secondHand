package com.serhat.secondhand.auth.application;

import lombok.RequiredArgsConstructor;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class TokenCleanupScheduler {

    private final TokenService tokenService;

    @Scheduled(fixedRateString = "${app.auth.token-cleanup-interval}")
    @SchedulerLock(name = "tokenCleanupScheduler", lockAtMostFor = "PT4M30S", lockAtLeastFor = "PT30S")
    public void cleanupExpiredTokens() {
        tokenService.cleanupExpiredTokens();
    }
}