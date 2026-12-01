package com.serhat.secondhand.support.validator;

import com.serhat.secondhand.user.domain.entity.UserSanction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionSource;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;
import com.serhat.secondhand.user.domain.repository.UserSanctionRepository;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.entity.OrderItem;
import com.serhat.secondhand.order.repository.OrderRepository;
import com.serhat.secondhand.payment.entity.Payment;
import com.serhat.secondhand.payment.repository.PaymentRepository;
import com.serhat.secondhand.support.dto.CreateSupportRequestRequest;
import com.serhat.secondhand.support.entity.SupportRequestStatus;
import com.serhat.secondhand.support.entity.SupportSubjectType;
import com.serhat.secondhand.support.repository.SupportRequestRepository;
import com.serhat.secondhand.support.util.SupportErrorCodes;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;

/**
 * Resolves and authorizes the record a help request is about.
 * <p>
 * Buyers may pick any line of their order; sellers only the lines they sold. A payment is owned by its
 * sender or receiver and inherits its order's lines; a payment with no order (listing fee, wallet) takes no lines.
 * One open request per user and record.
 */
@Component
@RequiredArgsConstructor
public class SupportRequestValidator {

    public static final List<SupportRequestStatus> OPEN_STATUSES =
            List.of(SupportRequestStatus.OPEN, SupportRequestStatus.IN_PROGRESS);

    private final OrderRepository orderRepository;
    private final PaymentRepository paymentRepository;
    private final SupportRequestRepository supportRequestRepository;
    private final UserSanctionRepository userSanctionRepository;

    public record ResolvedSubject(Order order, Payment payment, UserSanction sanction, Set<Long> orderItemIds) {
    }

    public Result<ResolvedSubject> resolve(Long userId, CreateSupportRequestRequest request) {
        return switch (request.subjectType()) {
            case ORDER -> resolveOrder(userId, request);
            case PAYMENT -> resolvePayment(userId, request);
            case SANCTION -> resolveSanction(userId, request);
        };
    }

    /**
     * An appeal against the user's own running sanction. Complaint sanctions are appealed on the complaint,
     * so only admin and legacy sanctions qualify; no order lines; one open appeal per sanction.
     */
    private Result<ResolvedSubject> resolveSanction(Long userId, CreateSupportRequestRequest request) {
        if (request.sanctionId() == null) {
            return Result.error(SupportErrorCodes.SUPPORT_SUBJECT_REQUIRED);
        }
        UserSanction sanction = userSanctionRepository.findById(request.sanctionId()).orElse(null);
        if (sanction == null) {
            return Result.error(SupportErrorCodes.SUPPORT_SANCTION_NOT_FOUND);
        }
        if (sanction.getUser() == null || !Objects.equals(sanction.getUser().getId(), userId)) {
            return Result.error(SupportErrorCodes.SUPPORT_SUBJECT_NOT_OWNED);
        }
        if (sanction.getSource() == SanctionSource.COMPLAINT || sanction.getStatus() != SanctionStatus.ACTIVE) {
            return Result.error(SupportErrorCodes.SUPPORT_SANCTION_NOT_APPEALABLE);
        }
        if (request.orderItemIds() != null && !request.orderItemIds().isEmpty()) {
            return Result.error(SupportErrorCodes.SUPPORT_ITEMS_NOT_ALLOWED);
        }
        if (supportRequestRepository.existsByUser_IdAndSanction_IdAndStatusIn(userId, sanction.getId(), OPEN_STATUSES)) {
            return Result.error(SupportErrorCodes.SUPPORT_REQUEST_ALREADY_OPEN);
        }
        return Result.success(new ResolvedSubject(null, null, sanction, Set.of()));
    }

    private Result<ResolvedSubject> resolveOrder(Long userId, CreateSupportRequestRequest request) {
        if (request.orderId() == null) {
            return Result.error(SupportErrorCodes.SUPPORT_SUBJECT_REQUIRED);
        }
        Order order = orderRepository.findByIdWithOrderItemsAndSellers(request.orderId()).orElse(null);
        if (order == null) {
            return Result.error(SupportErrorCodes.SUPPORT_ORDER_NOT_FOUND);
        }
        List<OrderItem> allowed = allowedItems(order, userId);
        if (allowed.isEmpty()) {
            return Result.error(SupportErrorCodes.SUPPORT_SUBJECT_NOT_OWNED);
        }
        if (supportRequestRepository.existsByUser_IdAndOrder_IdAndStatusIn(userId, order.getId(), OPEN_STATUSES)) {
            return Result.error(SupportErrorCodes.SUPPORT_REQUEST_ALREADY_OPEN);
        }
        Result<Set<Long>> items = selectItems(request.orderItemIds(), allowed, null, false);
        if (items.isError()) {
            return items.propagateError();
        }
        return Result.success(new ResolvedSubject(order, null, null, items.getData()));
    }

    private Result<ResolvedSubject> resolvePayment(Long userId, CreateSupportRequestRequest request) {
        if (request.paymentId() == null) {
            return Result.error(SupportErrorCodes.SUPPORT_SUBJECT_REQUIRED);
        }
        Payment payment = paymentRepository.findById(request.paymentId()).orElse(null);
        if (payment == null) {
            return Result.error(SupportErrorCodes.SUPPORT_PAYMENT_NOT_FOUND);
        }
        boolean owner = (payment.getFromUser() != null && Objects.equals(payment.getFromUser().getId(), userId))
                || (payment.getToUser() != null && Objects.equals(payment.getToUser().getId(), userId));
        if (!owner) {
            return Result.error(SupportErrorCodes.SUPPORT_SUBJECT_NOT_OWNED);
        }
        if (supportRequestRepository.existsByUser_IdAndPayment_IdAndStatusIn(userId, payment.getId(), OPEN_STATUSES)) {
            return Result.error(SupportErrorCodes.SUPPORT_REQUEST_ALREADY_OPEN);
        }
        Order order = payment.getOrderId() == null ? null
                : orderRepository.findByExternalIdWithOrderItemsAndSellers(payment.getOrderId()).orElse(null);
        if (order == null) {
            if (request.orderItemIds() != null && !request.orderItemIds().isEmpty()) {
                return Result.error(SupportErrorCodes.SUPPORT_ITEMS_NOT_ALLOWED);
            }
            return Result.success(new ResolvedSubject(null, payment, null, Set.of()));
        }
        List<OrderItem> allowed = allowedItems(order, userId);
        Result<Set<Long>> items = selectItems(request.orderItemIds(), allowed, payment.getOrderItemId(), true);
        if (items.isError()) {
            return items.propagateError();
        }
        return Result.success(new ResolvedSubject(order, payment, null, items.getData()));
    }

    /** Lines the user may reference: every line for the buyer, own lines for a seller. */
    private static List<OrderItem> allowedItems(Order order, Long userId) {
        if (order.getUser() != null && Objects.equals(order.getUser().getId(), userId)) {
            return order.getOrderItems();
        }
        return order.getOrderItems().stream()
                .filter(item -> item.getSeller() != null && Objects.equals(item.getSeller().getId(), userId))
                .toList();
    }

    /**
     * Explicit selection wins; with none, the payment's own line or the only allowed line is used.
     * An order request on a multi-line order must name its lines; a payment request may stay about the
     * payment as a whole ({@code wholeRecordAllowed}), since the payment record itself is the subject.
     */
    private static Result<Set<Long>> selectItems(List<Long> requested, List<OrderItem> allowed, Long paymentItemId,
                                                 boolean wholeRecordAllowed) {
        Set<Long> allowedIds = new LinkedHashSet<>();
        allowed.forEach(item -> allowedIds.add(item.getId()));
        if (requested == null || requested.isEmpty()) {
            if (paymentItemId != null && allowedIds.contains(paymentItemId)) {
                return Result.success(Set.of(paymentItemId));
            }
            if (allowedIds.size() == 1) {
                return Result.success(allowedIds);
            }
            return wholeRecordAllowed ? Result.success(Set.of()) : Result.error(SupportErrorCodes.SUPPORT_ITEMS_REQUIRED);
        }
        Set<Long> selected = new LinkedHashSet<>(requested);
        if (selected.contains(null) || !allowedIds.containsAll(selected)) {
            return Result.error(SupportErrorCodes.SUPPORT_ITEM_NOT_IN_ORDER);
        }
        return Result.success(selected);
    }
}
