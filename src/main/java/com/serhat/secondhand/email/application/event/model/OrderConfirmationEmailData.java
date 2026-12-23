package com.serhat.secondhand.email.application.event.model;

import com.serhat.secondhand.order.entity.enums.DeliveryMethod;
import lombok.Builder;

import java.util.List;

/** Buyer confirmation and seller sale emails. Amounts and dates are preformatted. */
@Builder
public record OrderConfirmationEmailData(
        String orderName,
        String totalAmount,
        List<EmailLineItem> items,
        DeliveryMethod deliveryMethod,
        String meetupLocation,
        /** Only the buyer's email carries the code. */
        String meetupVerificationCode,
        List<String> shippingAddress,
        String orderDate,
        String paymentMethod,
        String notes,
        // Seller email breakdown; null when the payout equals what the buyer paid.
        String couponCode,
        String listingAmount,
        String couponDiscountAmount,
        String paidAmount,
        String payoutAmount,
        String commissionAmount,
        String shippingDeductionAmount,
        String commissionRate
) {
}
