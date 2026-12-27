package com.serhat.secondhand.support.application;

import com.serhat.secondhand.core.dto.PageRequests;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.order.entity.OrderItem;
import com.serhat.secondhand.support.application.event.SupportRequestSubmittedEvent;
import com.serhat.secondhand.support.dto.CreateSupportRequestRequest;
import com.serhat.secondhand.support.dto.SupportRequestDto;
import com.serhat.secondhand.support.entity.SupportRequest;
import com.serhat.secondhand.support.entity.SupportRequestStatus;
import com.serhat.secondhand.support.mapper.SupportRequestMapper;
import com.serhat.secondhand.support.repository.SupportRequestRepository;
import com.serhat.secondhand.support.validator.SupportRequestValidator;
import com.serhat.secondhand.user.domain.repository.UserRepository;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.support.util.SupportErrorCodes;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Year;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.LinkedHashSet;
import org.springframework.data.domain.PageImpl;

/** User side of help requests raised from orders and payment records. */
@Service
@RequiredArgsConstructor
@Slf4j
public class SupportRequestService {

    private final SupportRequestRepository supportRequestRepository;
    private final SupportRequestValidator supportRequestValidator;
    private final SupportRequestMapper supportRequestMapper;
    private final UserRepository userRepository;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional
    public Result<SupportRequestDto> create(Long userId, CreateSupportRequestRequest request) {
        Result<SupportRequestValidator.ResolvedSubject> resolved = supportRequestValidator.resolve(userId, request);
        if (resolved.isError()) {
            return resolved.propagateError();
        }
        SupportRequestValidator.ResolvedSubject subject = resolved.getData();

        SupportRequest entity = SupportRequest.builder()
                .requestNo(nextRequestNo())
                .user(userRepository.getReferenceById(userId))
                .subjectType(request.subjectType())
                .order(subject.order())
                .payment(subject.payment())
                .sanction(subject.sanction())
                .orderItemIds(new LinkedHashSet<>(subject.orderItemIds()))
                .category(request.category())
                .message(request.message().trim())
                .status(SupportRequestStatus.OPEN)
                .build();
        try {
            supportRequestRepository.saveAndFlush(entity);
        } catch (DataIntegrityViolationException e) {
            // A concurrent submit for the same record won the open-request unique index (V71).
            throw new BusinessException(SupportErrorCodes.SUPPORT_REQUEST_ALREADY_OPEN);
        }

        String subjectLabel = subject.sanction() != null
                ? "sanction:" + subject.sanction().getSanctionNo()
                : subject.order() != null
                        ? subject.order().getOrderNumber()
                        : "payment:" + subject.payment().getId();
        eventPublisher.publishEvent(new SupportRequestSubmittedEvent(
                entity.getId(), entity.getRequestNo(), userId, subjectLabel, entity.getCategory(), entity.getCreatedAt()));
        log.info("Support request {} created by user {} for {} ({} item(s))",
                entity.getRequestNo(), userId, subjectLabel, entity.getOrderItemIds().size());

        return Result.success(toDtos(List.of(entity)).get(0));
    }

    @Transactional(readOnly = true)
    public Page<SupportRequestDto> listMine(Long userId, Long orderId, UUID paymentId, UUID sanctionId, int page, int size) {
        Pageable pageable = PageRequests.of(page, size);
        Page<SupportRequest> requests;
        if (orderId != null) {
            requests = supportRequestRepository.findByUser_IdAndOrder_IdOrderByCreatedAtDesc(userId, orderId, pageable);
        } else if (sanctionId != null) {
            requests = supportRequestRepository.findByUser_IdAndSanction_IdOrderByCreatedAtDesc(userId, sanctionId, pageable);
        } else if (paymentId != null) {
            requests = supportRequestRepository.findByUser_IdAndPayment_IdOrderByCreatedAtDesc(userId, paymentId, pageable);
        } else {
            requests = supportRequestRepository.findByUser_IdOrderByCreatedAtDesc(userId, pageable);
        }
        List<SupportRequestDto> dtos = toDtos(requests.getContent());
        return new PageImpl<>(dtos, pageable, requests.getTotalElements());
    }

    private List<SupportRequestDto> toDtos(Collection<SupportRequest> requests) {
        Map<Long, OrderItem> items = loadItems(requests);
        return requests.stream().map(r -> supportRequestMapper.toDto(r, items, false)).toList();
    }

    private Map<Long, OrderItem> loadItems(Collection<SupportRequest> requests) {
        Set<Long> ids = new HashSet<>();
        requests.forEach(r -> ids.addAll(r.getOrderItemIds()));
        if (ids.isEmpty()) {
            return Map.of();
        }
        return supportRequestRepository.findOrderItemsWithListing(ids).stream()
                .collect(Collectors.toMap(OrderItem::getId, Function.identity()));
    }

    private String nextRequestNo() {
        return String.format("SUP-%d-%04d", Year.now().getValue(), supportRequestRepository.nextRequestNoSequence());
    }
}
