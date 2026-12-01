package com.serhat.secondhand.admin.repository;

import com.serhat.secondhand.admin.entity.AdminToken;
import com.serhat.secondhand.auth.domain.entity.enums.TokenStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface AdminTokenRepository extends JpaRepository<AdminToken, Long> {

    Optional<AdminToken> findByTokenHash(String tokenHash);

    @Modifying
    @Query("UPDATE AdminToken t SET t.tokenStatus = :revoked WHERE t.familyId = :familyId AND t.tokenStatus = :active")
    int revokeFamily(@Param("familyId") String familyId,
                     @Param("active") TokenStatus active,
                     @Param("revoked") TokenStatus revoked);

    @Modifying
    @Query("UPDATE AdminToken t SET t.tokenStatus = :revoked WHERE t.admin.id = :adminId AND t.tokenStatus = :active")
    int revokeAllForAdmin(@Param("adminId") Long adminId,
                          @Param("active") TokenStatus active,
                          @Param("revoked") TokenStatus revoked);
}
