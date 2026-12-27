package com.serhat.secondhand.dashboard.application.port;

import java.time.LocalDateTime;
import java.util.List;

public interface OfferStatisticsPort {

    List<StatusCount> countOffersBySellerAndStatusGrouped(Long sellerId, LocalDateTime startDate, LocalDateTime endDate);

    List<StatusCount> countOffersByBuyerAndStatusGrouped(Long buyerId, LocalDateTime startDate, LocalDateTime endDate);
}
