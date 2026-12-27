package com.serhat.secondhand.checkout.application;

import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.order.dto.CheckoutRequest;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.entity.OrderItem;
import com.serhat.secondhand.order.util.OrderAmountAllocator;
import com.serhat.secondhand.payment.dto.PaymentRequest;
import com.serhat.secondhand.payment.entity.PaymentDirection;
import com.serhat.secondhand.payment.entity.PaymentStatus;
import com.serhat.secondhand.payment.entity.PaymentTransactionType;
import com.serhat.secondhand.payment.util.PaymentProcessingConstants;
import com.serhat.secondhand.pricing.dto.PricingResultDto;
import com.serhat.secondhand.user.application.SystemAccountService;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class OrderPaymentRequestFactory {

    private final SystemAccountService systemAccountService;

    public List<PaymentRequest> buildOrderPaymentRequests(User user, Order order,
                                                          CheckoutRequest request, PricingResultDto pricing,
                                                          String orderNumber, UUID orderExternalId) {
        return OrderAmountAllocator.allocate(order).stream()
                .map(itemAmount -> {
                    OrderItem item = itemAmount.item();
                    String idempotencyKey = orderNumber + "-item-" + item.getId();
                    return buildOrderPaymentRequestForItem(user, item, itemAmount.amount(), request, idempotencyKey, orderExternalId);
                })
                .collect(Collectors.toList());
    }

    /** Flat cargo fee, buyer to system account; no order item, so it never touches escrow. */
    public PaymentRequest buildShippingFeePaymentRequest(User user, Order order, CheckoutRequest request,
                                                         String orderNumber, UUID orderExternalId) {
        Listing listing = order.getOrderItems().get(0).getListing();
        return PaymentRequest.builder()
                .fromUserId(user.getId())
                .toUserId(systemAccountService.getSystemUser().getId())
                .receiverName(PaymentProcessingConstants.SYSTEM_RECEIVER_NAME)
                .receiverSurname(PaymentProcessingConstants.PAYMENT_RECEIVER_SURNAME)
                .listingId(listing.getId())
                .orderItemId(null)
                .listingTitle(listing.getTitle())
                .listingNo(listing.getListingNo())
                .amount(order.getShippingFee())
                .currency(order.getCurrency() != null ? order.getCurrency().name() : "TRY")
                .providerName(request.getProviderName() != null ? request.getProviderName() : "EWALLET")
                .transactionType(PaymentTransactionType.SHIPPING_FEE)
                .paymentDirection(PaymentDirection.OUTGOING)
                .verificationCode(request.getPaymentVerificationCode())
                .agreementsAccepted(request.isAgreementsAccepted())
                .acceptedAgreementIds(request.getAcceptedAgreementIds())
                .idempotencyKey(orderNumber + "-shipping")
                .orderId(orderExternalId)
                .build();
    }

    public PaymentRequest buildOrderPaymentRequestForItem(User user, OrderItem item,
                                                          BigDecimal itemPayableAmount, CheckoutRequest request,
                                                          String idempotencyKey, UUID orderExternalId) {
        String providerName = request.getProviderName() != null ? request.getProviderName() : "EWALLET";
        Listing listing = item.getListing();
        return PaymentRequest.builder()
                .fromUserId(user.getId())
                .toUserId(item.getSeller().getId())
                .receiverName(PaymentProcessingConstants.SYSTEM_RECEIVER_NAME)
                .receiverSurname(PaymentProcessingConstants.ESCROW_RECEIVER_SURNAME)
                .listingId(listing.getId())
                .orderItemId(item.getId())
                .listingTitle(listing.getTitle())
                .listingNo(listing.getListingNo())
                .amount(itemPayableAmount)
                .currency(listing.getCurrency() != null ? listing.getCurrency().name() : "TRY")
                .providerName(providerName)
                .transactionType(PaymentTransactionType.ITEM_PURCHASE)
                .paymentDirection(PaymentDirection.OUTGOING)
                .verificationCode(request.getPaymentVerificationCode())
                .agreementsAccepted(request.isAgreementsAccepted())
                .acceptedAgreementIds(request.getAcceptedAgreementIds())
                .idempotencyKey(idempotencyKey)
                .status(PaymentStatus.ESCROW)
                .orderId(orderExternalId)
                .build();
    }
}
