package com.serhat.secondhand.listing.domain.repository.listing;

import com.serhat.secondhand.listing.domain.entity.ListingView;
import com.serhat.secondhand.listing.domain.repository.projection.AggregatedViewStatsProjection;
import com.serhat.secondhand.listing.domain.repository.projection.DailyViewStatsProjection;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Repository
public interface ListingViewRepository extends JpaRepository<ListingView, UUID> {

    long countByListingId(UUID listingId);




    @Query(value = "SELECT COUNT(v.id) AS totalViews, " +
            "COUNT(DISTINCT COALESCE(v.user_id::text, NULLIF(v.ip_hash, ''), v.session_id)) AS uniqueViews " +
            "FROM listing_views v " +
            "JOIN listings l ON v.listing_id = l.id " +
            "WHERE l.seller_id = :sellerId " +
            "AND v.viewed_at BETWEEN :startDate AND :endDate", nativeQuery = true)
    List<AggregatedViewStatsProjection> getAggregatedStats(@Param("sellerId") Long sellerId,
                                                           @Param("startDate") LocalDateTime startDate,
                                                           @Param("endDate") LocalDateTime endDate);

    @Query(value = """
            SELECT 
                COUNT(*) AS totalViews,
                COUNT(DISTINCT COALESCE(CAST(lv.user_id AS VARCHAR), NULLIF(lv.ip_hash, ''), lv.session_id)) AS uniqueViews,
                CAST(lv.viewed_at AS DATE) AS viewDate,
                COUNT(*) AS dailyCount
            FROM listing_views lv
            WHERE lv.listing_id = :listingId
            AND lv.viewed_at BETWEEN :startDate AND :endDate
            GROUP BY CAST(lv.viewed_at AS DATE)
            ORDER BY viewDate
            """, nativeQuery = true)
    List<DailyViewStatsProjection> getViewStatisticsWithDailyBreakdown(
            @Param("listingId") UUID listingId,
            @Param("startDate") LocalDateTime startDate,
            @Param("endDate") LocalDateTime endDate);
}