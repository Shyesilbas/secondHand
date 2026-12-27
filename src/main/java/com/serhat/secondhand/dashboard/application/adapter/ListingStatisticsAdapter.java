package com.serhat.secondhand.dashboard.application.adapter;

import com.serhat.secondhand.dashboard.application.port.ListingStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.ListingSummary;
import com.serhat.secondhand.dashboard.application.port.StatusCount;
import com.serhat.secondhand.listing.domain.repository.listing.ListingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class ListingStatisticsAdapter implements ListingStatisticsPort {

    private final ListingRepository listingRepository;

    @Override
    public List<StatusCount> countBySellerGroupedByStatus(Long sellerId) {
        return listingRepository.countBySellerIdGroupedByStatus(sellerId).stream()
                .map(row -> new StatusCount(row.status().name(), row.count()))
                .toList();
    }

    @Override
    public List<ListingSummary> findAllByIdIn(List<UUID> ids) {
        return listingRepository.findAllById(ids).stream()
                .map(l -> new ListingSummary(l.getId(), l.getListingNo(), l.getTitle(), l.getImageUrl()))
                .toList();
    }
}
