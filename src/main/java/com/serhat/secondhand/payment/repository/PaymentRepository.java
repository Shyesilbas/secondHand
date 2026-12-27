package com.serhat.secondhand.payment.repository;

import com.serhat.secondhand.payment.entity.Payment;
import com.serhat.secondhand.payment.repository.projection.PaymentStatsRow;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PaymentRepository extends JpaRepository<Payment, UUID>, JpaSpecificationExecutor<Payment> {

       List<Payment> findByOrderIdAndToUserIdAndOrderItemId(UUID orderId, Long toUserId, Long orderItemId);

       @Query("SELECT p FROM Payment p " +
                     "LEFT JOIN FETCH p.fromUser " +
                     "LEFT JOIN FETCH p.toUser " +
                     "WHERE p.fromUser.id = :userId OR p.toUser.id = :userId")
       Page<Payment> findByUserId(@Param("userId") Long userId, Pageable pageable);

       @Query("SELECT new com.serhat.secondhand.payment.repository.projection.PaymentStatsRow(" +
                     "COUNT(p), " +
                     "SUM(CASE WHEN p.isSuccess = true THEN 1L ELSE 0L END), " +
                     "SUM(CASE WHEN (p.toUser.id = :userId AND (p.fromUser.id IS NULL OR p.fromUser.id != :userId) AND p.isSuccess = true AND p.status = 'COMPLETED') THEN p.amount + COALESCE(e.platformSubsidy, 0) - COALESCE(e.commissionAmount, 0) - COALESCE(e.shippingDeduction, 0) ELSE 0 END), "
                     +
                     "SUM(CASE WHEN (p.fromUser.id = :userId AND (p.toUser.id IS NULL OR p.toUser.id != :userId) AND p.isSuccess = true) THEN p.amount ELSE 0 END), "
                     +
                     "SUM(CASE WHEN (p.toUser.id = :userId AND (p.fromUser.id IS NULL OR p.fromUser.id != :userId) AND p.isSuccess = true AND p.orderItemId IS NOT NULL AND p.status = 'ESCROW') THEN p.amount + COALESCE(e.platformSubsidy, 0) - COALESCE(e.commissionAmount, 0) - COALESCE(e.shippingDeduction, 0) ELSE 0 END)) "
                     +
                     "FROM Payment p LEFT JOIN Escrow e ON e.orderItem.id = p.orderItemId WHERE (p.fromUser.id = :userId OR p.toUser.id = :userId) " +
                     "AND (:providerName IS NULL OR p.providerName = :providerName)")
       List<PaymentStatsRow> getPaymentStats(@Param("userId") Long userId, @Param("providerName") String providerName);

       /** Failed attempts are stored with the same key, so only a payment that went through counts as a repeat. */
       @Query("SELECT p FROM Payment p WHERE p.idempotencyKey = :idempotencyKey AND p.fromUser.id = :fromUserId AND p.isSuccess = true")
       Optional<Payment> findSuccessfulByIdempotencyKey(@Param("idempotencyKey") String idempotencyKey,
                     @Param("fromUserId") Long fromUserId);

       @Query("SELECT SUM(p.amount) FROM Payment p " +
                     "WHERE p.fromUser.id = :userId " +
                     "AND p.providerName = 'EWALLET' " +
                     "AND p.paymentDirection = com.serhat.secondhand.payment.entity.PaymentDirection.OUTGOING " +
                     "AND p.processedAt >= :startOfMonth " +
                     "AND p.isSuccess = true")
       BigDecimal sumMonthlyEwalletSpending(@Param("userId") Long userId,
                     @Param("startOfMonth") LocalDateTime startOfMonth);
}
