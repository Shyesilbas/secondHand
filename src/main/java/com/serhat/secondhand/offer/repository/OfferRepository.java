package com.serhat.secondhand.offer.repository;

import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.offer.entity.Offer;
import com.serhat.secondhand.offer.entity.OfferStatus;
import com.serhat.secondhand.offer.repository.projection.OfferStatusCount;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface OfferRepository extends JpaRepository<Offer, UUID> {

    @EntityGraph(attributePaths = {"listing", "buyer", "seller"})
    List<Offer> findAllByStatusInAndExpiresAtBefore(Collection<OfferStatus> statuses, LocalDateTime now);

    /**
     * Expires the offer only if it is still in an expirable status at the version the scheduler read and
     * its deadline has passed; returns rows changed. A concurrent checkout (completeIfAccepted) wins cleanly.
     */
    @Modifying(flushAutomatically = true)
    @Query("UPDATE Offer o SET o.status = com.serhat.secondhand.offer.entity.OfferStatus.EXPIRED,"
            + " o.version = o.version + 1, o.updatedAt = :now"
            + " WHERE o.id = :id AND o.version = :version AND o.status IN :statuses AND o.expiresAt < :now")
    int expireIfOverdue(@Param("id") UUID id,
                        @Param("version") Long version,
                        @Param("statuses") Collection<OfferStatus> statuses,
                        @Param("now") LocalDateTime now);

    @EntityGraph(attributePaths = {"listing"})
    List<Offer> findWithListingByIdIn(Collection<UUID> ids);

    Optional<Offer> findByIdAndBuyerId(UUID id, Long buyerId);

    /** Completes the offer only if it is still ACCEPTED at the version checkout read; returns rows changed. */
    @Modifying(flushAutomatically = true)
    @Query("UPDATE Offer o SET o.status = com.serhat.secondhand.offer.entity.OfferStatus.COMPLETED,"
            + " o.version = o.version + 1, o.updatedAt = :now"
            + " WHERE o.id = :id AND o.version = :version AND o.status = com.serhat.secondhand.offer.entity.OfferStatus.ACCEPTED")
    int completeIfAccepted(@Param("id") UUID id,
                           @Param("version") Long version,
                           @Param("now") LocalDateTime now);

    boolean existsByListingAndStatusAndIdNot(Listing listing, OfferStatus status, UUID id);

    @EntityGraph(attributePaths = {"listing", "buyer", "seller"})
    Page<Offer> findByBuyerId(Long buyerId, Pageable pageable);

    @EntityGraph(attributePaths = {"listing", "buyer", "seller"})
    Page<Offer> findBySellerId(Long sellerId, Pageable pageable);

    @Query("SELECT new com.serhat.secondhand.offer.repository.projection.OfferStatusCount(o.status, COUNT(o)) " +
           "FROM Offer o WHERE o.seller.id = :sellerId AND o.createdAt BETWEEN :startDate AND :endDate GROUP BY o.status")
    List<OfferStatusCount> countOffersBySellerAndStatusGrouped(@Param("sellerId") Long sellerId,
                                                             @Param("startDate") LocalDateTime startDate,
                                                             @Param("endDate") LocalDateTime endDate);

    @Query("SELECT new com.serhat.secondhand.offer.repository.projection.OfferStatusCount(o.status, COUNT(o)) " +
           "FROM Offer o WHERE o.buyer.id = :buyerId AND o.createdAt BETWEEN :startDate AND :endDate GROUP BY o.status")
    List<OfferStatusCount> countOffersByBuyerAndStatusGrouped(@Param("buyerId") Long buyerId,
                                                            @Param("startDate") LocalDateTime startDate,
                                                            @Param("endDate") LocalDateTime endDate);
}