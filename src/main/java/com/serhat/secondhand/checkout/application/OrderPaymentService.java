package com.serhat.secondhand.checkout.application;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.ewallet.application.EWalletService;
import com.serhat.secondhand.order.dto.CheckoutRequest;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.payment.application.PaymentProcessor;
import com.serhat.secondhand.payment.dto.PaymentDto;
import com.serhat.secondhand.payment.dto.PaymentRequest;
import com.serhat.secondhand.payment.entity.PaymentDirection;
import com.serhat.secondhand.payment.entity.PaymentTransactionType;
import com.serhat.secondhand.payment.util.PaymentErrorCodes;
import com.serhat.secondhand.pricing.dto.PricingResultDto;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.interceptor.TransactionAspectSupport;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Executes checkout payments for an order without mutating the order entity;
 * CheckoutOrchestrator reflects the outcome onto the order state.
 */
@Service
@RequiredArgsConstructor
@Slf4j
@Transactional
public class OrderPaymentService {

    private final PaymentProcessor paymentProcessor;
    private final OrderPaymentRequestFactory orderPaymentRequestFactory;
    private final EWalletService eWalletService;

    public Result<List<PaymentDto>> processPaymentsForOrder(User user, Order order,
                                                            CheckoutRequest request, String orderNumber,
                                                            PricingResultDto pricing, UUID orderExternalId) {
        log.info("Processing payments for order: {}", orderNumber);

        List<PaymentRequest> paymentRequests = orderPaymentRequestFactory.buildOrderPaymentRequests(
                user, order, request, pricing, orderNumber, orderExternalId);
        if (order.getShippingFee() != null && order.getShippingFee().signum() > 0) {
            paymentRequests = new ArrayList<>(paymentRequests);
            paymentRequests.add(orderPaymentRequestFactory.buildShippingFeePaymentRequest(
                    user, order, request, orderNumber, orderExternalId));
        }
        log.debug("Created {} payment requests for order", paymentRequests.size());

        return processPaymentBatch(user.getId(), paymentRequests);
    }

    public Result<List<PaymentDto>> processPaymentBatch(Long userId, List<PaymentRequest> paymentRequests) {
        if (paymentRequests == null || paymentRequests.isEmpty()) {
            return Result.error("Payment list cannot be empty.");
        }

        for (PaymentRequest request : paymentRequests) {
            Result<Void> validationResult = validatePurchaseRequest(request);
            if (validationResult.isError()) {
                return validationResult.propagateError();
            }
        }

        Result<Void> balanceResult = validateAggregateEWalletBalance(userId, paymentRequests);
        if (balanceResult.isError()) {
            return balanceResult.propagateError();
        }

        List<PaymentDto> results = new ArrayList<>();
        for (PaymentRequest request : paymentRequests) {
            Result<PaymentDto> result = paymentProcessor.executeSinglePayment(userId, request);
            if (result.isError()) {
                if (!results.isEmpty()) {
                    TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
                }
                return result.propagateError();
            }
            results.add(result.getData());
        }

        return Result.success(results);
    }

    private Result<Void> validatePurchaseRequest(PaymentRequest request) {
        if (request.transactionType() != PaymentTransactionType.ITEM_PURCHASE
                && request.transactionType() != PaymentTransactionType.SHIPPING_FEE) {
            return Result.error(PaymentErrorCodes.INVALID_TXN_TYPE);
        }
        if (request.paymentDirection() != PaymentDirection.OUTGOING) {
            return Result.error(PaymentErrorCodes.INVALID_DIRECTION);
        }
        return Result.success();
    }

    private Result<Void> validateAggregateEWalletBalance(Long userId, List<PaymentRequest> paymentRequests) {
        BigDecimal totalEWalletAmount = paymentRequests.stream()
                .filter(request -> request.providerName() == null || "EWALLET".equals(request.providerName()))
                .map(PaymentRequest::amount)
                .filter(amount -> amount != null)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (totalEWalletAmount.compareTo(BigDecimal.ZERO) <= 0) {
            return Result.success();
        }

        if (!eWalletService.hasSufficientBalance(userId, totalEWalletAmount)) {
            return Result.error(PaymentErrorCodes.INSUFFICIENT_EWALLET_BALANCE);
        }

        return Result.success();
    }
}
