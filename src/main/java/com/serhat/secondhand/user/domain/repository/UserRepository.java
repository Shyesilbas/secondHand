package com.serhat.secondhand.user.domain.repository;

import com.serhat.secondhand.user.domain.entity.User;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import com.serhat.secondhand.user.domain.entity.enums.AccountStatus;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    boolean existsByPhoneNumber(String phoneNumber);

    Optional<User> findById(Long id);

    /**
     * One expression only: a match on name or surname is also a match on "name surname", and the expression is
     * written exactly as the V56 trigram index so PostgreSQL can use it.
     */
    @Query(value = "SELECT * FROM users u WHERE LOWER(u.name || ' ' || u.surname) LIKE '%' || LOWER(:query) || '%' " +
           "ORDER BY u.name ASC, u.id ASC", nativeQuery = true)
    List<User> searchUsers(@Param("query") String query, Pageable pageable);

    @Query("SELECT COUNT(u) FROM User u WHERE NOT EXISTS "
            + "(SELECT 1 FROM Order o WHERE o.user = u AND o.paymentStatus = com.serhat.secondhand.payment.entity.PaymentStatus.COMPLETED)")
    long countUsersNeverCompletedPaidOrder();

    @Query("SELECT COUNT(u) FROM User u WHERE NOT EXISTS "
            + "(SELECT 1 FROM Order o WHERE o.user = u AND o.paymentStatus = com.serhat.secondhand.payment.entity.PaymentStatus.COMPLETED AND o.createdAt >= :cutoff)")
    long countUsersWithNoCompletedPaidOrderSince(
            @Param("cutoff") LocalDateTime cutoff);

    @Query("SELECT COUNT(u) FROM User u WHERE EXISTS "
            + "(SELECT 1 FROM Order o1 WHERE o1.user = u AND o1.paymentStatus = com.serhat.secondhand.payment.entity.PaymentStatus.COMPLETED) "
            + "AND NOT EXISTS "
            + "(SELECT 1 FROM Order o2 WHERE o2.user = u AND o2.paymentStatus = com.serhat.secondhand.payment.entity.PaymentStatus.COMPLETED AND o2.createdAt >= :cutoff)")
    long countReturningDormantBuyersSince(
            @Param("cutoff") LocalDateTime cutoff);

    long countByAccountVerifiedTrue();

    @Query("SELECT u.id FROM User u WHERE u.plan = 'PREMIUM' AND u.expirationDate < :now")
    List<Long> findExpiredPremiumUserIds(@Param("now") LocalDateTime now);

    /** Atomically takes one Aura slot for today; returns 0 when today's limit is already used up. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            UPDATE users
               SET daily_aura_usage = CASE WHEN daily_aura_reset_date = :today THEN daily_aura_usage + 1 ELSE 1 END,
                   daily_aura_reset_date = :today
             WHERE id = :userId
               AND acc_status = 'ACTIVE'
               AND (daily_aura_reset_date IS DISTINCT FROM :today OR daily_aura_usage < :dailyLimit)
            """, nativeQuery = true)
    int reserveAuraSlot(@Param("userId") Long userId, @Param("today") LocalDate today,
                        @Param("dailyLimit") int dailyLimit);

    /** Gives back a slot taken today by {@link #reserveAuraSlot} when the question could not be answered. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            UPDATE users SET daily_aura_usage = daily_aura_usage - 1
             WHERE id = :userId AND daily_aura_reset_date = :today AND daily_aura_usage > 0
            """, nativeQuery = true)
    int releaseAuraSlot(@Param("userId") Long userId, @Param("today") LocalDate today);

    interface RestrictionState {
        AccountStatus getAccountStatus();
        LocalDateTime getBannedUntil();
        boolean isChatRestricted();
        boolean isListingRestricted();
    }

    @Query(
            "SELECT u.accountStatus AS accountStatus, u.bannedUntil AS bannedUntil, " +
            "u.chatRestricted AS chatRestricted, u.listingRestricted AS listingRestricted " +
            "FROM User u WHERE u.id = :id")
    Optional<RestrictionState> findRestrictionStateById(@Param("id") Long id);
}
