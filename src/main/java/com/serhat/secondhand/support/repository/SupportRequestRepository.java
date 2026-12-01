package com.serhat.secondhand.support.repository;

import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.order.entity.OrderItem;
import com.serhat.secondhand.support.entity.SupportRequest;
import com.serhat.secondhand.support.entity.SupportRequestStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SupportRequestRepository extends JpaRepository<SupportRequest, Long> {

    @Query(value = "SELECT nextval('support_request_no_seq')", nativeQuery = true)
    long nextRequestNoSequence();

    boolean existsByUser_IdAndOrder_IdAndStatusIn(Long userId, Long orderId, Collection<SupportRequestStatus> statuses);

    boolean existsByUser_IdAndPayment_IdAndStatusIn(Long userId, UUID paymentId, Collection<SupportRequestStatus> statuses);

    boolean existsByUser_IdAndSanction_IdAndStatusIn(Long userId, UUID sanctionId, Collection<SupportRequestStatus> statuses);

    @EntityGraph(attributePaths = {"order", "payment"})
    Page<SupportRequest> findByUser_IdOrderByCreatedAtDesc(Long userId, Pageable pageable);

    @EntityGraph(attributePaths = {"order", "payment"})
    Page<SupportRequest> findByUser_IdAndOrder_IdOrderByCreatedAtDesc(Long userId, Long orderId, Pageable pageable);

    @EntityGraph(attributePaths = {"order", "payment"})
    Page<SupportRequest> findByUser_IdAndPayment_IdOrderByCreatedAtDesc(Long userId, UUID paymentId, Pageable pageable);

    Page<SupportRequest> findByUser_IdAndSanction_IdOrderByCreatedAtDesc(Long userId, UUID sanctionId, Pageable pageable);

    @Query("SELECT r FROM SupportRequest r JOIN FETCH r.user LEFT JOIN FETCH r.order o LEFT JOIN FETCH o.user "
            + "LEFT JOIN FETCH r.payment LEFT JOIN FETCH r.sanction LEFT JOIN FETCH r.assignedAdmin WHERE r.id = :id")
    Optional<SupportRequest> findByIdWithDetails(@Param("id") Long id);

    @Query("SELECT r FROM SupportRequest r LEFT JOIN FETCH r.user LEFT JOIN FETCH r.order WHERE r.id IN :ids")
    List<SupportRequest> findAllWithUserAndOrder(@Param("ids") Collection<Long> ids);

    long countByStatusIn(Collection<SupportRequestStatus> statuses);

    long countByUser_IdAndStatusIn(Long userId, Collection<SupportRequestStatus> statuses);

    @Query("SELECT oi FROM OrderItem oi LEFT JOIN FETCH oi.listing LEFT JOIN FETCH oi.seller WHERE oi.id IN :ids")
    List<OrderItem> findOrderItemsWithListing(@Param("ids") Collection<Long> ids);

    /** Marks an OPEN request as being handled when its task is claimed; resolved requests are untouched. */
    @Modifying
    @Query("UPDATE SupportRequest r SET r.status = com.serhat.secondhand.support.entity.SupportRequestStatus.IN_PROGRESS, "
            + "r.assignedAdmin = :admin, r.updatedAt = :now WHERE r.id = :id "
            + "AND r.status = com.serhat.secondhand.support.entity.SupportRequestStatus.OPEN")
    int markInProgress(@Param("id") Long id, @Param("admin") AdminAccount admin, @Param("now") LocalDateTime now);

    /** Moves an IN_PROGRESS request to the admin its task was transferred to; other states are untouched. */
    @Modifying
    @Query("UPDATE SupportRequest r SET r.assignedAdmin = :admin, r.updatedAt = :now WHERE r.id = :id "
            + "AND r.status = com.serhat.secondhand.support.entity.SupportRequestStatus.IN_PROGRESS")
    int reassignHandler(@Param("id") Long id, @Param("admin") AdminAccount admin, @Param("now") LocalDateTime now);

    /**
     * Answers and closes a request only while it is still unresolved, so two admins answering at once cannot
     * both succeed (the loser gets 0 and an "already resolved" error instead of overwriting the answer).
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE SupportRequest r SET r.status = com.serhat.secondhand.support.entity.SupportRequestStatus.RESOLVED, "
            + "r.adminResponse = :response, r.resolvedAt = :now, r.assignedAdmin = :admin, r.updatedAt = :now "
            + "WHERE r.id = :id AND r.status <> com.serhat.secondhand.support.entity.SupportRequestStatus.RESOLVED")
    int resolveIfOpen(@Param("id") Long id, @Param("response") String response, @Param("admin") AdminAccount admin,
                      @Param("now") LocalDateTime now);
}
