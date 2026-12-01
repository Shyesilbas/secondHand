package com.serhat.secondhand.admin.repository;

import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.admin.entity.AdminAvailability;
import com.serhat.secondhand.admin.entity.AdminStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;

import java.util.List;
import java.util.Optional;

public interface AdminAccountRepository extends JpaRepository<AdminAccount, Long> {

    Optional<AdminAccount> findByEmailIgnoreCase(String email);

    Optional<AdminAccount> findByAdminNoIgnoreCase(String adminNo);

    boolean existsByEmailIgnoreCase(String email);

    @Query(value = "SELECT nextval('admin_no_seq')", nativeQuery = true)
    long nextAdminNoSequence();

    List<AdminAccount> findByStatusAndAvailability(AdminStatus status, AdminAvailability availability);

    /** Targeted write so routing never overwrites a concurrent availability change on the same row. */
    @Modifying
    @Query("UPDATE AdminAccount a SET a.lastAssignedAt = :now WHERE a.id = :id")
    int touchLastAssigned(@Param("id") Long id, @Param("now") LocalDateTime now);

    long countByStatusAndAvailability(AdminStatus status, AdminAvailability availability);
}
