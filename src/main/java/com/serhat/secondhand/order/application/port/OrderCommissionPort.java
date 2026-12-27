package com.serhat.secondhand.order.application.port;

import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Outbound port for quoting seller commission without depending on the escrow module. */
public interface OrderCommissionPort {

    record CommissionQuote(BigDecimal amount, BigDecimal ratePercent) {
    }

    CommissionQuote quote(ListingType listingType, LocalDateTime orderCreatedAt, BigDecimal grossAmount);
}
