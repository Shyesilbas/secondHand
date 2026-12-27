package com.serhat.secondhand.order.application;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.WriterException;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.order.application.event.OrderStatusChangedEvent;
import com.serhat.secondhand.order.dto.OrderDto;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.entity.enums.OrderStatus;
import com.serhat.secondhand.order.mapper.OrderMapper;
import com.serhat.secondhand.order.repository.OrderRepository;
import com.serhat.secondhand.order.util.MeetupCodes;
import com.serhat.secondhand.order.util.OrderBusinessConstants;
import com.serhat.secondhand.order.util.OrderErrorCodes;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.LocalDateTime;

/**
 * Safe Meetup handshake: the buyer shows a code or its QR image, the seller enters it. A correct code moves the
 * order to {@code HANDOVER_CONFIRMED}; paying the seller out is {@link OrderCompletionService}'s job.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class OrderMeetupService {

    private final OrderRepository orderRepository;
    private final OrderMapper orderMapper;
    private final OrderLogService orderLog;
    private final ApplicationEventPublisher eventPublisher;

    public Result<Void> verifyMeetupCode(String orderNumber, String code, User user) {
        Order order = orderRepository.findByOrderNumberWithItemsAndSellers(orderNumber)
                .orElse(null);
        if (order == null) {
            return Result.error(OrderErrorCodes.ORDER_NOT_FOUND);
        }

        // Verify that user is the seller of items in this order
        boolean isSeller = order.getOrderItems().stream()
                .anyMatch(item -> item.getSeller().getId().equals(user.getId()));
        if (!isSeller) {
            return Result.error(OrderErrorCodes.NOT_AUTHORIZED_FOR_ORDER);
        }

        if (MeetupCodes.isExpired(order)) {
            return Result.error(OrderErrorCodes.MEETUP_CODE_EXPIRED);
        }

        // Check lock state
        if (order.getVerificationLockedUntil() != null) {
            if (order.getVerificationLockedUntil().isAfter(LocalDateTime.now())) {
                return Result.error("Verification is locked until " + order.getVerificationLockedUntil(), OrderErrorCodes.VERIFICATION_LOCKED.getCode());
            } else {
                // Lock expired, reset attempts
                order.setVerificationAttempts(0);
                order.setVerificationLockedUntil(null);
                if (order.getStatus() == OrderStatus.VERIFICATION_LOCKED) {
                    order.setStatus(OrderStatus.MEETUP_PENDING);
                }
            }
        }

        if (!order.getStatus().isMeetupVerifiable()) {
            return Result.error("Order is not in a verification pending state", OrderErrorCodes.ORDER_CANNOT_BE_COMPLETED.getCode());
        }

        if (MeetupCodes.matches(order, code)) {
            OrderStatus oldStatus = order.getStatus();
            order.setStatus(OrderStatus.HANDOVER_CONFIRMED);
            order.setMeetupVerifiedAt(LocalDateTime.now());
            order.setVerificationAttempts(0);
            order.setVerificationLockedUntil(null);
            Order savedOrder = orderRepository.save(order);

            eventPublisher.publishEvent(new OrderStatusChangedEvent(savedOrder, oldStatus.name(), OrderStatus.HANDOVER_CONFIRMED.name()));
            orderLog.logStatusChanged(savedOrder.getOrderNumber(), oldStatus.name(), "HANDOVER_CONFIRMED");

            return Result.success();
        } else {
            int newAttempts = order.getVerificationAttempts() + 1;
            order.setVerificationAttempts(newAttempts);
            if (newAttempts >= OrderBusinessConstants.MEETUP_CODE_MAX_ATTEMPTS) {
                OrderStatus oldStatus = order.getStatus();
                order.setStatus(OrderStatus.VERIFICATION_LOCKED);
                order.setVerificationLockedUntil(LocalDateTime.now().plusMinutes(OrderBusinessConstants.MEETUP_CODE_LOCK_MINUTES));
                Order savedOrder = orderRepository.save(order);

                eventPublisher.publishEvent(new OrderStatusChangedEvent(savedOrder, oldStatus.name(), OrderStatus.VERIFICATION_LOCKED.name()));
                orderLog.logStatusChanged(savedOrder.getOrderNumber(), oldStatus.name(), "VERIFICATION_LOCKED");

                return Result.errorKeepingChanges("Too many failed attempts. Verification locked for "
                        + OrderBusinessConstants.MEETUP_CODE_LOCK_MINUTES + " minutes.", OrderErrorCodes.VERIFICATION_LOCKED.getCode());
            } else {
                orderRepository.save(order);
                return Result.errorKeepingChanges("Meetup verification code is incorrect. Attempts left: " + (OrderBusinessConstants.MEETUP_CODE_MAX_ATTEMPTS - newAttempts), OrderErrorCodes.MEETUP_VERIFICATION_FAILED.getCode());
            }
        }
    }

    public Result<OrderDto> regenerateMeetupCode(String orderNumber, User user) {
        Order order = orderRepository.findByOrderNumberWithItemsAndSellers(orderNumber)
                .orElse(null);
        if (order == null) {
            return Result.error(OrderErrorCodes.ORDER_NOT_FOUND);
        }

        boolean isBuyer = order.getUser().getId().equals(user.getId());
        if (!isBuyer) {
            return Result.error(OrderErrorCodes.NOT_AUTHORIZED_FOR_ORDER);
        }

        if (MeetupCodes.isJustIssued(order)) {
            return Result.error("Please wait at least " + OrderBusinessConstants.MEETUP_CODE_RENEWAL_WAIT_SECONDS
                    + " seconds between code regenerations", "RATE_LIMIT_EXCEEDED");
        }

        MeetupCodes.issue(order);
        Order savedOrder = orderRepository.save(order);

        OrderDto dto = orderMapper.toDto(savedOrder);
        dto.setMeetupVerificationCode(savedOrder.getMeetupVerificationCode());
        return Result.success(dto);
    }

    public byte[] generateMeetupQrCode(String orderNumber, User user) {
        Order order = orderRepository.findByOrderNumberWithItemsAndSellers(orderNumber)
                .orElseThrow(() -> new BusinessException(OrderErrorCodes.ORDER_NOT_FOUND));

        boolean isBuyer = order.getUser().getId().equals(user.getId());
        if (!isBuyer) {
            throw new BusinessException(OrderErrorCodes.NOT_AUTHORIZED_FOR_ORDER);
        }

        if (order.getMeetupVerificationCodeHash() == null) {
            MeetupCodes.issue(order);
            orderRepository.save(order);
        }

        String qrContent = order.getMeetupVerificationCode();
        if (qrContent == null) {
            MeetupCodes.issue(order);
            orderRepository.save(order);
            qrContent = order.getMeetupVerificationCode();
        }

        try {
            QRCodeWriter qrCodeWriter = new QRCodeWriter();
            BitMatrix bitMatrix = qrCodeWriter.encode(
                    qrContent,
                    BarcodeFormat.QR_CODE,
                    250,
                    250
            );

            ByteArrayOutputStream pngOutputStream = new ByteArrayOutputStream();
            MatrixToImageWriter.writeToStream(
                    bitMatrix,
                    "PNG",
                    pngOutputStream
            );
            return pngOutputStream.toByteArray();
        } catch (WriterException | IOException e) {
            throw new BusinessException(OrderErrorCodes.MEETUP_QR_GENERATION_FAILED, e);
        }
    }
}
