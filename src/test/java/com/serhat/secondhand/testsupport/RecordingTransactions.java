package com.serhat.secondhand.testsupport;

import com.serhat.secondhand.core.result.ResultRollbackAspect;
import org.springframework.aop.aspectj.annotation.AspectJProxyFactory;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.TransactionManager;
import org.springframework.transaction.annotation.AnnotationTransactionAttributeSource;
import org.springframework.transaction.interceptor.TransactionInterceptor;
import org.springframework.transaction.support.AbstractPlatformTransactionManager;
import org.springframework.transaction.support.DefaultTransactionStatus;
import org.springframework.transaction.support.SmartTransactionObject;

/**
 * Runs a service behind the real {@code @Transactional} interceptor and {@link ResultRollbackAspect} without
 * a database, and records whether each transaction ended in a commit or a rollback. Nested calls join the
 * running transaction, as they do with a real transaction manager. Single-threaded use only.
 */
public final class RecordingTransactions extends AbstractPlatformTransactionManager {

    private int commits;
    private int rollbacks;
    private Transaction running;

    @SuppressWarnings("unchecked")
    public <T> T proxy(T service) {
        AspectJProxyFactory factory = new AspectJProxyFactory(service);
        factory.setProxyTargetClass(true);
        factory.addAdvice(new TransactionInterceptor((TransactionManager) this, new AnnotationTransactionAttributeSource()));
        factory.addAspect(new ResultRollbackAspect());
        return (T) factory.getProxy();
    }

    public int commits() {
        return commits;
    }

    public int rollbacks() {
        return rollbacks;
    }

    @Override
    protected Object doGetTransaction() {
        return running != null ? running : new Transaction();
    }

    @Override
    protected boolean isExistingTransaction(Object transaction) {
        return transaction == running;
    }

    @Override
    protected void doBegin(Object transaction, TransactionDefinition definition) {
        running = (Transaction) transaction;
    }

    @Override
    protected void doSetRollbackOnly(DefaultTransactionStatus status) {
        running.rollbackOnly = true;
    }

    @Override
    protected void doCommit(DefaultTransactionStatus status) {
        commits++;
    }

    @Override
    protected void doRollback(DefaultTransactionStatus status) {
        rollbacks++;
    }

    @Override
    protected void doCleanupAfterCompletion(Object transaction) {
        running = null;
    }

    private static final class Transaction implements SmartTransactionObject {
        private boolean rollbackOnly;

        @Override
        public boolean isRollbackOnly() {
            return rollbackOnly;
        }
    }
}
