package com.serhat.secondhand.user.application;

import com.serhat.secondhand.user.application.port.GreatSellerReviewPort;
import com.serhat.secondhand.user.application.port.GreatSellerReviewPort.SellerReviewSummary;
import com.serhat.secondhand.user.application.port.GreatSellerSalesPort;
import com.serhat.secondhand.user.domain.dto.GreatSellerPublicProfileDto;
import com.serhat.secondhand.user.domain.dto.GreatSellerStatusDto;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.entity.enums.AccountStatus;
import com.serhat.secondhand.user.domain.greatseller.GreatSellerPolicy;
import com.serhat.secondhand.user.domain.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class GreatSellerService {

    private final UserRepository userRepository;
    private final GreatSellerSalesPort salesPort;
    private final GreatSellerReviewPort reviewPort;

    private static final int MAX_SALES_ROW_SCAN = 120;

    @Transactional(readOnly = true)
    public GreatSellerStatusDto getStatus(Long sellerId) {
        if (sellerId == null || !userRepository.existsById(sellerId)) {
            return emptyStatus();
        }

        LocalDateTime end = LocalDateTime.now();
        LocalDateTime start = end.minusDays(GreatSellerPolicy.ROLLING_WINDOW_DAYS);

        long salesCount = salesPort.countQualifyingSales(
                sellerId,
                start,
                end,
                GreatSellerPolicy.MIN_UNIT_PRICE_TRY);

        SellerReviewSummary reviewSummary = reviewPort.getReviewSummary(sellerId);
        long reviewers = reviewSummary.distinctReviewers();
        double avgRating = reviewSummary.averageRating();

        boolean salesMet = salesCount >= GreatSellerPolicy.MIN_QUALIFYING_SALES;
        boolean reviewersMet = reviewers >= GreatSellerPolicy.MIN_DISTINCT_REVIEWERS;
        boolean ratingMet = avgRating >= GreatSellerPolicy.MIN_AVERAGE_RATING;

        return GreatSellerStatusDto.builder()
                .eligible(salesMet && reviewersMet && ratingMet)
                .qualifyingSalesLastWindow(Math.toIntExact(Math.min(salesCount, Integer.MAX_VALUE)))
                .qualifyingSalesTarget(GreatSellerPolicy.MIN_QUALIFYING_SALES)
                .salesMet(salesMet)
                .distinctReviewerCount(Math.toIntExact(Math.min(reviewers, Integer.MAX_VALUE)))
                .distinctReviewerTarget(GreatSellerPolicy.MIN_DISTINCT_REVIEWERS)
                .reviewersMet(reviewersMet)
                .averageRating(round2(avgRating))
                .minimumAverageRating(GreatSellerPolicy.MIN_AVERAGE_RATING)
                .ratingMet(ratingMet)
                .minUnitPriceThreshold(GreatSellerPolicy.MIN_UNIT_PRICE_TRY)
                .rollingWindowDays(GreatSellerPolicy.ROLLING_WINDOW_DAYS)
                .build();
    }

    @Transactional(readOnly = true)
    public Map<Long, Boolean> eligibleFlagsBySellerIds(Collection<Long> sellerIds) {
        if (sellerIds == null || sellerIds.isEmpty()) {
            return Map.of();
        }
        Set<Long> unique = sellerIds.stream().filter(Objects::nonNull).collect(Collectors.toCollection(LinkedHashSet::new));
        if (unique.isEmpty()) {
            return Map.of();
        }
        LocalDateTime end = LocalDateTime.now();
        LocalDateTime start = end.minusDays(GreatSellerPolicy.ROLLING_WINDOW_DAYS);

        Map<Long, Long> salesBySeller = salesPort.countQualifyingSalesBySellerIds(
                unique,
                start,
                end,
                GreatSellerPolicy.MIN_UNIT_PRICE_TRY);

        Map<Long, SellerReviewSummary> reviewBySeller = reviewPort.getReviewSummariesBySellerIds(new ArrayList<>(unique));

        Map<Long, Boolean> out = new HashMap<>();
        for (Long id : unique) {
            long sales = salesBySeller.getOrDefault(id, 0L);
            SellerReviewSummary agg = reviewBySeller.getOrDefault(id, SellerReviewSummary.ZERO);
            boolean salesMet = sales >= GreatSellerPolicy.MIN_QUALIFYING_SALES;
            boolean eligible = salesMet && passesGreatSellerReviewCriteria(agg);
            out.put(id, eligible);
        }
        return out;
    }

    /** Anasayfa: satış şartı tek GROUP BY; yorum metrikleri toplu (N+1 yok). */
    @Transactional(readOnly = true)
    public List<GreatSellerPublicProfileDto> listGreatSellerProfiles(int limit) {
        int safeLimit = Math.max(1, Math.min(48, limit));
        LocalDateTime end = LocalDateTime.now();
        LocalDateTime start = end.minusDays(GreatSellerPolicy.ROLLING_WINDOW_DAYS);
        List<Long> candidateSalesOrder = salesPort.findCandidateSellerIdsBySalesVolume(
                start,
                end,
                GreatSellerPolicy.MIN_UNIT_PRICE_TRY,
                GreatSellerPolicy.MIN_QUALIFYING_SALES,
                MAX_SALES_ROW_SCAN);

        if (candidateSalesOrder.size() > safeLimit * 4) {
            candidateSalesOrder = candidateSalesOrder.subList(0, safeLimit * 4);
        }
        if (candidateSalesOrder.isEmpty()) {
            return List.of();
        }

        Map<Long, SellerReviewSummary> reviewAggBySeller = reviewPort.getReviewSummariesBySellerIds(candidateSalesOrder);

        List<Long> qualifyingOrder = new ArrayList<>();
        for (Long sid : candidateSalesOrder) {
            SellerReviewSummary agg = reviewAggBySeller.getOrDefault(sid, SellerReviewSummary.ZERO);
            if (passesGreatSellerReviewCriteria(agg)) {
                qualifyingOrder.add(sid);
                if (qualifyingOrder.size() >= safeLimit * 4) {
                    break;
                }
            }
        }
        if (qualifyingOrder.isEmpty()) {
            return List.of();
        }

        Map<Long, User> byId = userRepository.findAllById(qualifyingOrder).stream()
                .collect(Collectors.toMap(User::getId, u -> u));

        List<GreatSellerPublicProfileDto> out = new ArrayList<>();
        for (Long id : qualifyingOrder) {
            User u = byId.get(id);
            if (u != null && u.getAccountStatus() == AccountStatus.ACTIVE) {
                SellerReviewSummary agg = reviewAggBySeller.getOrDefault(id, SellerReviewSummary.ZERO);
                out.add(GreatSellerPublicProfileDto.builder()
                        .id(u.getId())
                        .name(u.getName())
                        .surname(u.getSurname())
                        .averageRating(round2(agg.averageRating()))
                        .createdAt(u.getAccountCreationDate().atStartOfDay())
                        .build());
                if (out.size() >= safeLimit) {
                    break;
                }
            }
        }
        return out;
    }

    private static boolean passesGreatSellerReviewCriteria(SellerReviewSummary agg) {
        return agg.distinctReviewers() >= GreatSellerPolicy.MIN_DISTINCT_REVIEWERS
                && agg.averageRating() >= GreatSellerPolicy.MIN_AVERAGE_RATING;
    }

    private static double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }

    private GreatSellerStatusDto emptyStatus() {
        return GreatSellerStatusDto.builder()
                .eligible(false)
                .qualifyingSalesLastWindow(0)
                .qualifyingSalesTarget(GreatSellerPolicy.MIN_QUALIFYING_SALES)
                .salesMet(false)
                .distinctReviewerCount(0)
                .distinctReviewerTarget(GreatSellerPolicy.MIN_DISTINCT_REVIEWERS)
                .reviewersMet(false)
                .averageRating(0.0)
                .minimumAverageRating(GreatSellerPolicy.MIN_AVERAGE_RATING)
                .ratingMet(false)
                .minUnitPriceThreshold(GreatSellerPolicy.MIN_UNIT_PRICE_TRY)
                .rollingWindowDays(GreatSellerPolicy.ROLLING_WINDOW_DAYS)
                .build();
    }
}
