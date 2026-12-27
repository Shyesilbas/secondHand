package com.serhat.secondhand.dashboard.application.adapter;

import com.serhat.secondhand.dashboard.application.port.OfferStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.StatusCount;
import com.serhat.secondhand.offer.repository.OfferRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

@Component
@RequiredArgsConstructor
public class OfferStatisticsAdapter implements OfferStatisticsPort {

    private final OfferRepository offerRepository;

    @Override
    public List<StatusCount> countOffersBySellerAndStatusGrouped(Long sellerId, LocalDateTime startDate, LocalDateTime endDate) {
        return offerRepository.countOffersBySellerAndStatusGrouped(sellerId, startDate, endDate).stream()
                .map(row -> new StatusCount(row.status().name(), row.count()))
                .toList();
    }

    @Override
    public List<StatusCount> countOffersByBuyerAndStatusGrouped(Long buyerId, LocalDateTime startDate, LocalDateTime endDate) {
        return offerRepository.countOffersByBuyerAndStatusGrouped(buyerId, startDate, endDate).stream()
                .map(row -> new StatusCount(row.status().name(), row.count()))
                .toList();
    }
}
