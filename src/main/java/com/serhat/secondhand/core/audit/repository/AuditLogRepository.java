package com.serhat.secondhand.core.audit.repository;

import com.serhat.secondhand.core.audit.entity.AuditLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {

    Page<AuditLog> findAllByOrderByCreatedAtDesc(Pageable pageable);

    List<AuditLog> findByUserEmailOrderByCreatedAtDesc(String userEmail);

    Page<AuditLog> findByUserEmailOrderByCreatedAtDesc(String userEmail, Pageable pageable);

    Page<AuditLog> findByEventTypeOrderByCreatedAtDesc(AuditLog.AuditEventType eventType, Pageable pageable);

    /** Admin actions whose details carry {@code target=<pattern>}; callers pass the escaped LIKE pattern. */
    @Query("SELECT a FROM AuditLog a WHERE a.eventType = com.serhat.secondhand.core.audit.entity.AuditLog.AuditEventType.ADMIN_ACTION "
            + "AND a.details LIKE :pattern ORDER BY a.createdAt DESC")
    Page<AuditLog> findAdminActionsByDetailsLike(@Param("pattern") String pattern, Pageable pageable);
}
