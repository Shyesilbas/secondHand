package com.serhat.secondhand.user.application.port;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Map;

/** Outbound port for Great Seller qualifying sales queries without coupling user to order or payment. */
public interface GreatSellerSalesPort {

    long countQualifyingSales(Long sellerId, LocalDateTime start, LocalDateTime end, BigDecimal minUnitPriceTry);

    Map<Long, Long> countQualifyingSalesBySellerIds(
            Collection<Long> sellerIds,
            LocalDateTime start,
            LocalDateTime end,
            BigDecimal minUnitPriceTry);

    List<Long> findCandidateSellerIdsBySalesVolume(
            LocalDateTime start,
            LocalDateTime end,
            BigDecimal minUnitPriceTry,
            long minQualifyingSales,
            int maxCandidates);
}
