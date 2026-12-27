package com.serhat.secondhand.order.application.adapter;

import com.serhat.secondhand.listing.domain.entity.enums.base.Currency;
import com.serhat.secondhand.order.entity.enums.OrderStatus;
import com.serhat.secondhand.order.repository.OrderItemRepository;
import com.serhat.secondhand.payment.entity.PaymentStatus;
import com.serhat.secondhand.user.application.port.GreatSellerSalesPort;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Component
@RequiredArgsConstructor
public class GreatSellerSalesAdapter implements GreatSellerSalesPort {

    private final OrderItemRepository orderItemRepository;

    @Override
    public long countQualifyingSales(Long sellerId, LocalDateTime start, LocalDateTime end, BigDecimal minUnitPriceTry) {
        return orderItemRepository.countGreatSellerEligibleSales(
                sellerId,
                PaymentStatus.COMPLETED,
                OrderStatus.CANCELLED,
                OrderStatus.REFUNDED,
                start,
                end,
                minUnitPriceTry,
                Currency.TRY);
    }

    @Override
    public Map<Long, Long> countQualifyingSalesBySellerIds(
            Collection<Long> sellerIds,
            LocalDateTime start,
            LocalDateTime end,
            BigDecimal minUnitPriceTry) {
        Map<Long, Long> salesBySeller = new HashMap<>();
        var rows = orderItemRepository.countGreatSellerEligibleSalesBySellerIds(
                sellerIds,
                PaymentStatus.COMPLETED,
                OrderStatus.CANCELLED,
                OrderStatus.REFUNDED,
                start,
                end,
                minUnitPriceTry,
                Currency.TRY);
        for (var row : rows) {
            salesBySeller.put(row.sellerId(), row.salesCount());
        }
        return salesBySeller;
    }

    @Override
    public List<Long> findCandidateSellerIdsBySalesVolume(
            LocalDateTime start,
            LocalDateTime end,
            BigDecimal minUnitPriceTry,
            long minQualifyingSales,
            int maxCandidates) {
        var rows = orderItemRepository.findSellerIdsWithGreatSellerEligibleSalesVolume(
                PaymentStatus.COMPLETED,
                OrderStatus.CANCELLED,
                OrderStatus.REFUNDED,
                start,
                end,
                minUnitPriceTry,
                Currency.TRY,
                minQualifyingSales,
                PageRequest.of(0, maxCandidates));
        List<Long> sellerIds = new ArrayList<>(rows.size());
        for (var row : rows) {
            sellerIds.add(row.sellerId());
        }
        return sellerIds;
    }
}
