package com.serhat.secondhand.agreements.repository;

import com.serhat.secondhand.agreements.entity.UserAgreement;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserAgreementRepository extends JpaRepository<UserAgreement, UUID> {
    Optional<UserAgreement> findByUser_IdAndAgreement_AgreementId(Long userId, UUID agreementId);

    @EntityGraph(attributePaths = "agreement")
    List<UserAgreement> findByUser_IdOrderByAcceptedDateDesc(Long userId);
}
