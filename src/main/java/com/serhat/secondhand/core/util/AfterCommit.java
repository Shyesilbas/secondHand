package com.serhat.secondhand.core.util;

import lombok.extern.slf4j.Slf4j;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** Runs a side effect (Redis, Kafka, email) once the current transaction commits, or at once without one. */
@Slf4j
public final class AfterCommit {

    private AfterCommit() {
    }

    /** A failure reaches the caller of the commit. */
    public static void run(Runnable action) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            action.run();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                action.run();
            }
        });
    }

    /**
     * For side effects that must not turn an already committed change into an error response: a failure after
     * the commit is logged with {@code description}. Without a transaction it is thrown.
     */
    public static void runOrLog(String description, Runnable action) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            action.run();
            return;
        }
        run(() -> {
            try {
                action.run();
            } catch (RuntimeException e) {
                log.warn("After commit, failed to {}", description, e);
            }
        });
    }
}
