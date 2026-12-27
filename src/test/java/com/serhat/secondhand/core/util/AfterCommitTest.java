package com.serhat.secondhand.core.util;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AfterCommitTest {

    private final AtomicInteger runs = new AtomicInteger();

    @AfterEach
    void tearDown() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    private static void commit() {
        TransactionSynchronizationManager.getSynchronizations().forEach(TransactionSynchronization::afterCommit);
    }

    @Test
    void waitsForTheCommitInsideATransaction() {
        TransactionSynchronizationManager.initSynchronization();

        AfterCommit.run(runs::incrementAndGet);
        AfterCommit.runOrLog("count", runs::incrementAndGet);

        assertThat(runs).hasValue(0);
        commit();
        assertThat(runs).hasValue(2);
    }

    @Test
    void runsAtOnceWithoutATransaction() {
        AfterCommit.run(runs::incrementAndGet);
        AfterCommit.runOrLog("count", runs::incrementAndGet);

        assertThat(runs).hasValue(2);
    }

    @Test
    void onlyTheLoggedVariantHidesAFailureAfterTheCommit() {
        Runnable failing = () -> {
            throw new IllegalStateException("redis down");
        };
        assertThatThrownBy(() -> AfterCommit.runOrLog("fail", failing)).isInstanceOf(IllegalStateException.class);

        TransactionSynchronizationManager.initSynchronization();
        AfterCommit.runOrLog("fail", failing);
        assertThatCode(AfterCommitTest::commit).doesNotThrowAnyException();

        AfterCommit.run(failing);
        assertThatThrownBy(AfterCommitTest::commit).isInstanceOf(IllegalStateException.class);
    }
}
