package com.serhat.secondhand.admin.dto;

import java.math.BigDecimal;

public record AdminOrderPricingDto(
        BigDecimal subtotal,
        BigDecimal campaignDiscount,
        String couponCode,
        BigDecimal couponDiscount,
        BigDecimal discountTotal,
        BigDecimal shippingFee,
        BigDecimal sellerShippingCharge,
        boolean shippingFeeRefunded,
        BigDecimal totalAmount
) {
}
