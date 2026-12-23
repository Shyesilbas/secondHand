package com.serhat.secondhand.core.outbox;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/**
 * Settings shared by the order, payment and escrow outbox workers ({@code app.outbox} in application-app.yml).
 * {@code poll-delay} and {@code cleanup.cron} are read by the {@code @Scheduled} annotations.
 *
 * @param batchSize      events one poll picks up per outbox table
 * @param publishTimeout upper bound for waiting on a broker acknowledgement; a timeout counts as a failed attempt
 */
@ConfigurationProperties(prefix = "app.outbox")
public record OutboxProperties(int batchSize, Duration publishTimeout, Cleanup cleanup) {

    /** @param retentionDays days a PROCESSED event and a consumed event id are kept */
    public record Cleanup(int retentionDays) {
    }
}
