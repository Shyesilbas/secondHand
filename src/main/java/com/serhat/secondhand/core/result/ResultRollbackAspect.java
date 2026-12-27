package com.serhat.secondhand.core.result;

import org.aspectj.lang.annotation.AfterReturning;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.stereotype.Component;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.interceptor.TransactionAspectSupport;

/**
 * The one rule for {@link Result} and transactions: a {@code @Transactional} method that returns an error
 * does not keep what it wrote. Spring rolls back on exceptions only, so without this a managed entity that
 * was changed before its validation failed is still flushed on commit.
 *
 * <p>Only the method that opened the transaction decides. A nested method that returns an error leaves the
 * decision to its caller, which may recover from it; marking the shared transaction there would turn the
 * caller's successful answer into an {@code UnexpectedRollbackException}.
 *
 * <p>Errors whose writes are the point (a counted wrong code, an offer found expired) are returned with
 * {@link Result#errorKeepingChanges}.
 *
 * <p>Runs inside the transaction advice: both have the lowest precedence and Spring puts plain advisors
 * before aspects ({@code ResultRollbackAspectTest} pins this). Were it ever outside, the first error of an
 * outermost method would fail loudly with {@code NoTransactionException}.
 */
@Aspect
@Component
public class ResultRollbackAspect {

    @AfterReturning(
            pointcut = "execution(com.serhat.secondhand.core.result.Result com.serhat.secondhand..*.*(..))"
                    + " && (@annotation(org.springframework.transaction.annotation.Transactional)"
                    + " || @within(org.springframework.transaction.annotation.Transactional))",
            returning = "result")
    public void rollBackOnError(Result<?> result) {
        if (result == null || !result.isError() || result.isKeepChanges()) {
            return;
        }
        TransactionStatus status = TransactionAspectSupport.currentTransactionStatus();
        if (status.isNewTransaction()) {
            status.setRollbackOnly();
        }
    }
}
