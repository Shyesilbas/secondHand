package com.serhat.secondhand.support.application;

import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.payment.entity.Payment;
import com.serhat.secondhand.support.dto.CreateSupportRequestRequest;
import com.serhat.secondhand.support.entity.SupportCategory;
import com.serhat.secondhand.support.entity.SupportSubjectType;
import com.serhat.secondhand.support.mapper.SupportRequestMapper;
import com.serhat.secondhand.support.repository.SupportRequestRepository;
import com.serhat.secondhand.support.util.SupportErrorCodes;
import com.serhat.secondhand.support.validator.SupportRequestValidator;
import com.serhat.secondhand.user.domain.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;

import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class SupportRequestServiceTest {

    @Test
    void concurrentSubmitForTheSameRecordIsRejectedAsAlreadyOpen() {
        // Both submits passed the validator's "no open request" check; the database index decides.
        SupportRequestRepository repository = mock(SupportRequestRepository.class);
        SupportRequestValidator validator = mock(SupportRequestValidator.class);
        ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);
        UUID paymentId = UUID.randomUUID();
        Payment payment = Payment.builder().id(paymentId).build();
        CreateSupportRequestRequest request = new CreateSupportRequestRequest(SupportSubjectType.PAYMENT, null,
                paymentId, null, List.of(), SupportCategory.PAYMENT_ISSUE, "Odeme iki kez cekildi, kontrol eder misiniz?");
        when(validator.resolve(1L, request))
                .thenReturn(Result.success(new SupportRequestValidator.ResolvedSubject(null, payment, null, Set.of())));
        when(repository.saveAndFlush(any())).thenThrow(new DataIntegrityViolationException("uq_support_requests_open_payment"));

        SupportRequestService service = new SupportRequestService(repository, validator,
                mock(SupportRequestMapper.class), mock(UserRepository.class), events);

        assertThatThrownBy(() -> service.create(1L, request))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(SupportErrorCodes.SUPPORT_REQUEST_ALREADY_OPEN.getCode());
        verifyNoInteractions(events);
    }
}
