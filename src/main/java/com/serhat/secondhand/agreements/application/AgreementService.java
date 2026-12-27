package com.serhat.secondhand.agreements.application;

import com.serhat.secondhand.agreements.entity.Agreement;
import com.serhat.secondhand.agreements.entity.enums.AgreementType;
import com.serhat.secondhand.agreements.repository.AgreementRepository;
import com.serhat.secondhand.agreements.util.AgreementErrorCodes;
import com.serhat.secondhand.core.config.AgreementConfig;
import com.serhat.secondhand.core.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@Slf4j
@RequiredArgsConstructor
public class AgreementService {

    private static final String INITIAL_VERSION = "1.0.0";

    private final AgreementConfig agreementConfig;
    private final AgreementRepository agreementRepository;

    public List<Agreement> createAgreements() {
        log.info("Creating agreements for all types if they don't exist");
        
        for (AgreementType type : AgreementType.values()) {
            createAgreementIfNotExists(type);
        }
        
        return agreementRepository.findAll();
    }

    public Agreement createAgreementIfNotExists(AgreementType agreementType) {
        Optional<Agreement> existingAgreement = agreementRepository.findByAgreementType(agreementType);

        if (existingAgreement.isPresent()) {
            log.info("Agreement for type {} already exists, skipping creation", agreementType);
            return existingAgreement.get();
        }

        String content = getContentForType(agreementType);

        Agreement agreement = Agreement.builder()
                .agreementType(agreementType)
                .content(content)
                .version(INITIAL_VERSION)
                .createdDate(LocalDate.now())
                .updatedDate(LocalDate.now())
                .build();

        Agreement savedAgreement = agreementRepository.save(agreement);
        log.info("Created agreement for type: {}", agreementType);
        return savedAgreement;
    }

    private String getContentForType(AgreementType agreementType) {
        return switch (agreementType) {
            case TERMS_OF_SERVICE -> agreementConfig.getTermsOfService().getContent();
            case PRIVACY_POLICY -> agreementConfig.getPrivacyPolicy().getContent();
            case KVKK -> agreementConfig.getKvkk().getContent();
            case DISTANCE_SELLING -> agreementConfig.getDistanceSelling().getContent();
            case PAYMENT_TERMS -> agreementConfig.getPaymentTerms().getContent();
        };
    }

    public Agreement getAgreementByType(AgreementType agreementType) {
        return agreementRepository.findByAgreementType(agreementType)
                .orElseThrow(() -> new BusinessException(AgreementErrorCodes.AGREEMENT_NOT_FOUND));
    }

    public Agreement getAgreementById(UUID agreementId) {
        return agreementRepository.findById(agreementId)
                .orElseThrow(() -> new BusinessException(AgreementErrorCodes.AGREEMENT_NOT_FOUND));
    }

    public List<Agreement> getAllAgreements() {
        return agreementRepository.findAll();
    }
}
