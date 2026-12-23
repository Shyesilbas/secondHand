package com.serhat.secondhand.email.application.scheduler;

import org.springframework.beans.factory.annotation.Value;
import com.serhat.secondhand.email.domain.repository.EmailRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Component
@RequiredArgsConstructor
@Slf4j
public class EmailPurgeScheduler {

    private final EmailRepository emailRepository;

    @Value("${app.email.history.retention-days}")
    private int retentionDays;

    @Scheduled(cron = "${app.email.history.purge-cron}")
    @SchedulerLock(name = "emailPurgeScheduler", lockAtMostFor = "PT30M", lockAtLeastFor = "PT1M")
    @Transactional
    public void purgeOldEmails() {
        LocalDateTime cutoffDate = LocalDateTime.now().minusDays(retentionDays);
        log.info("Purging outbound email history logs older than {} days. Cutoff date: {}", retentionDays, cutoffDate);
        try {
            int deletedCount = emailRepository.deleteOldEmails(cutoffDate);
            log.info("Successfully deleted {} old email history log records.", deletedCount);
        } catch (Exception e) {
            log.error("Failed to purge old email records: {}", e.getMessage(), e);
        }
    }
}
