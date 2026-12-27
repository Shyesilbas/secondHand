package com.serhat.secondhand.core.result;

import com.serhat.secondhand.testsupport.RecordingTransactions;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.EnableAspectJAutoProxy;
import org.springframework.transaction.annotation.EnableTransactionManagement;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * An error {@link Result} rolls the transaction back. Runs in a Spring context wired like the application
 * (component scan, both advisors unordered), so a changed advice order or a missing bean fails here.
 */
class ResultRollbackAspectTest {

    private final RecordingTransactions transactions = new RecordingTransactions();
    private final AnnotationConfigApplicationContext context = new AnnotationConfigApplicationContext();
    private Outer outer;
    private Inner inner;

    @BeforeEach
    void setUp() {
        context.registerBean("transactionManager", RecordingTransactions.class, () -> transactions);
        context.register(Config.class, Outer.class, Inner.class);
        context.scan("com.serhat.secondhand.core.result");
        context.refresh();
        outer = context.getBean(Outer.class);
        inner = context.getBean(Inner.class);
    }

    @AfterEach
    void tearDown() {
        context.close();
    }

    @Test
    void errorRollsBack_successCommits() {
        assertThat(inner.save(false).isError()).isTrue();
        assertOutcome(0, 1);

        assertThat(inner.save(true).isSuccess()).isTrue();
        assertOutcome(1, 1);
    }

    @Test
    void errorKeepingChanges_commits() {
        Result<Void> result = inner.countWrongCode();

        assertThat(result.getErrorCode()).isEqualTo("WRONG_CODE");
        assertOutcome(1, 0);
    }

    @Test
    void callerThatRecoversFromANestedError_commits() {
        assertThat(outer.skipFailedInner().isSuccess()).isTrue();
        assertOutcome(1, 0);
    }

    @Test
    void callerThatReturnsANestedError_rollsBack() {
        assertThat(outer.propagateFailedInner().isError()).isTrue();
        assertOutcome(0, 1);
    }

    /** The nested service asked to keep its own write; that says nothing about what the caller wrote. */
    @Test
    void propagatedErrorKeepingChanges_rollsBack() {
        assertThat(outer.propagateWrongCode().getErrorCode()).isEqualTo("WRONG_CODE");
        assertOutcome(0, 1);
    }

    @Test
    void errorFromANonTransactionalHelper_leavesTheTransactionAlone() {
        assertThat(outer.recoverFromHelper().isSuccess()).isTrue();
        assertOutcome(1, 0);
    }

    @Test
    void methodLevelAnnotation_isCovered() {
        Helper helper = transactions.proxy(new Helper());

        assertThat(helper.saveInTransaction().isError()).isTrue();
        assertOutcome(0, 1);
    }

    private void assertOutcome(int commits, int rollbacks) {
        assertThat(transactions.commits()).as("commits").isEqualTo(commits);
        assertThat(transactions.rollbacks()).as("rollbacks").isEqualTo(rollbacks);
    }

    @EnableAspectJAutoProxy(proxyTargetClass = true)
    @EnableTransactionManagement(proxyTargetClass = true)
    static class Config {
    }

    @Transactional
    static class Inner {
        public Result<String> save(boolean valid) {
            return valid ? Result.success("saved") : Result.error("invalid", "INVALID");
        }

        public Result<Void> countWrongCode() {
            return Result.errorKeepingChanges("wrong", "WRONG_CODE");
        }
    }

    @Transactional
    static class Outer {
        private final Inner inner;
        private final Helper helper = new Helper();

        Outer(Inner inner) {
            this.inner = inner;
        }

        public Result<Void> skipFailedInner() {
            inner.save(false);
            return Result.success();
        }

        public Result<Void> propagateFailedInner() {
            return inner.save(false).propagateError();
        }

        public Result<Void> propagateWrongCode() {
            return inner.countWrongCode().propagateError();
        }

        public Result<Void> recoverFromHelper() {
            helper.check();
            return Result.success();
        }
    }

    static class Helper {
        public Result<Void> check() {
            return Result.error("invalid", "INVALID");
        }

        @Transactional
        public Result<Void> saveInTransaction() {
            return check();
        }
    }
}
