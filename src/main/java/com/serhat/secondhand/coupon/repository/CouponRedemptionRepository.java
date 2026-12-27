package com.serhat.secondhand.coupon.repository;

import com.serhat.secondhand.coupon.entity.Coupon;
import com.serhat.secondhand.coupon.entity.CouponRedemption;
import com.serhat.secondhand.coupon.repository.projection.CouponCount;
import com.serhat.secondhand.coupon.repository.projection.CouponUsageCount;
import com.serhat.secondhand.user.domain.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

@Repository
public interface CouponRedemptionRepository extends JpaRepository<CouponRedemption, UUID> {
    long countByCoupon(Coupon coupon);
    long countByCouponAndUser(Coupon coupon, User user);

    /** Rows of (coupon id, redemptions by everyone, redemptions by {@code userId}); unused coupons have no row. */
    @Query("""
            SELECT new com.serhat.secondhand.coupon.repository.projection.CouponUsageCount(
                r.coupon.id, COUNT(r), SUM(CASE WHEN r.user.id = :userId THEN 1L ELSE 0L END))
            FROM CouponRedemption r
            WHERE r.coupon.id IN :couponIds
            GROUP BY r.coupon.id
            """)
    List<CouponUsageCount> countUsageByCouponIds(@Param("couponIds") Collection<UUID> couponIds, @Param("userId") Long userId);

    /** Rows of (coupon id, redemptions by everyone); unused coupons have no row. */
    @Query("SELECT new com.serhat.secondhand.coupon.repository.projection.CouponCount(r.coupon.id, COUNT(r)) " +
           "FROM CouponRedemption r WHERE r.coupon.id IN :couponIds GROUP BY r.coupon.id")
    List<CouponCount> countByCouponIds(@Param("couponIds") Collection<UUID> couponIds);

    @Query("""
            SELECT r FROM CouponRedemption r
            JOIN FETCH r.coupon c
            LEFT JOIN FETCH r.order o
            WHERE r.user.id = :userId
            ORDER BY r.redeemedAt DESC
            """)
    List<CouponRedemption> findByUser_IdWithCouponAndOrderOrderByRedeemedAtDesc(@Param("userId") Long userId);
}


