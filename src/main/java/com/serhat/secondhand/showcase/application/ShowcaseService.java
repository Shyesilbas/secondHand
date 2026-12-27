package com.serhat.secondhand.showcase.application;

import com.serhat.secondhand.core.config.ShowcaseConfig;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.ewallet.application.EWalletService;
import com.serhat.secondhand.ewallet.dto.BalanceCheckDto;
import com.serhat.secondhand.listing.application.common.ListingQueryService;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.listing.util.ListingErrorCodes;
import com.serhat.secondhand.payment.application.PaymentProcessor;
import com.serhat.secondhand.payment.application.PaymentRequestFactory;
import com.serhat.secondhand.payment.dto.PaymentDto;
import com.serhat.secondhand.payment.dto.PaymentRequest;
import com.serhat.secondhand.payment.util.PaymentErrorCodes;
import com.serhat.secondhand.showcase.Showcase;
import com.serhat.secondhand.showcase.ShowcaseErrorCodes;
import com.serhat.secondhand.showcase.ShowcaseMapper;
import com.serhat.secondhand.showcase.ShowcaseStatus;
import com.serhat.secondhand.showcase.dto.ShowcaseDto;
import com.serhat.secondhand.showcase.dto.ShowcasePaymentRequest;
import com.serhat.secondhand.showcase.dto.ShowcasePricingDto;
import com.serhat.secondhand.showcase.dto.ShowcaseQuoteDto;
import com.serhat.secondhand.showcase.repository.ShowcaseRepository;
import com.serhat.secondhand.showcase.validator.ShowcaseValidator;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.user.application.PlanValidator;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import com.serhat.secondhand.core.dto.PageRequests;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import com.serhat.secondhand.core.dto.CachedPage;
import com.serhat.secondhand.user.application.UserBlockService;
import java.util.HashSet;
import java.util.Objects;
import java.util.Set;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.PageImpl;

@Service
@RequiredArgsConstructor
@Transactional
@Slf4j
public class ShowcaseService {

    private final ShowcaseConfig showcaseConfig;
    private final ShowcaseRepository showcaseRepository;
    private final ShowcaseMapper showcaseMapper;
    private final ListingQueryService listingService;
    private final PaymentProcessor paymentProcessor;
    private final UserService userService;
    private final ShowcaseValidator showcaseValidator;
    private final PaymentRequestFactory paymentRequestFactory;
    private final PlanValidator planValidator;
    private final ShowcasePricingCalculator showcasePricingCalculator;
    private final EWalletService eWalletService;
    private final UserBlockService userBlockService;

    private <T> Result<T> validateShowcaseDays(int days) {
        Result<Void> validationResult = showcaseValidator.validateDaysCount(days);
        if (validationResult.isError()) {
            return validationResult.propagateError();
        }
        return null;
    }

    @CacheEvict(value = "showcase:active:public", allEntries = true)
    public Result<ShowcaseDto> createShowcase(Long userId, ShowcasePaymentRequest request) {
        log.info("Creating showcase for user ID: {} and listing ID: {}", userId, request.listingId());

        // 1. Validate Days
        Result<ShowcaseDto> daysError = validateShowcaseDays(request.days());
        if (daysError != null) return daysError;

        // A repeated request (its first answer was lost) must neither charge nor create a second time.
        Optional<PaymentDto> earlierPayment = paymentProcessor.findCompletedPayment(userId, request.idempotencyKey());
        if (earlierPayment.isPresent()) {
            return replayCreate(earlierPayment.get(), userId, request);
        }

        // 2. Resolve User & Listing
        var userResult = userService.findById(userId);
        if (userResult.isError()) {
            return userResult.propagateError();
        }
        User user = userResult.getData();

        int currentSlotCount = showcaseRepository.countActiveByUserId(userId);
        planValidator.checkShowcaseSlot(user, currentSlotCount);

        return listingService.findById(request.listingId())
                .map(listing -> createShowcaseInternal(request, user, listing, userId))
                .orElseGet(() -> Result.error("Listing not found", ListingErrorCodes.LISTING_NOT_FOUND.toString()));
    }

    private Result<ShowcaseDto> replayCreate(PaymentDto payment, Long userId, ShowcasePaymentRequest request) {
        return showcaseRepository.findByUserIdAndStatusWithListing(userId, ShowcaseStatus.ACTIVE).stream()
                .filter(showcase -> isChargeFor(payment, showcase.getListing(), request))
                .findFirst()
                .map(showcase -> Result.success(showcaseMapper.toDto(showcase)))
                .orElseGet(() -> Result.error(PaymentErrorCodes.IDEMPOTENCY_KEY_CONFLICT));
    }

    private boolean isChargeFor(PaymentDto payment, Listing listing, ShowcasePaymentRequest request) {
        return listing.getId().equals(request.listingId())
                && listing.getId().equals(payment.listingId())
                && payment.amount().compareTo(showcasePricingCalculator.totalCost(request.days())) == 0;
    }

    private Result<ShowcaseDto> createShowcaseInternal(ShowcasePaymentRequest request, User user, Listing listing,
            Long userId) {
        boolean alreadyShowcased = showcaseRepository.existsByListingIdAndEndDateAfter(listing.getId(), LocalDateTime.now());
        Result<Void> eligibility = showcaseValidator.validateCanShowcase(listing, userId, alreadyShowcased);
        if (eligibility.isError()) {
            return eligibility.propagateError();
        }

        // Pricing Calculation
        BigDecimal showcaseDailyCost = showcasePricingCalculator.dailyCost();
        BigDecimal totalCost = showcasePricingCalculator.totalCost(request.days());

        // Payment Processing
        PaymentRequest paymentRequest = paymentRequestFactory.buildShowcasePaymentRequest(user, listing, request,
                totalCost);
        var paymentResult = paymentProcessor.executeSinglePayment(userId, paymentRequest);

        if (paymentResult.isError()) {
            return Result.error(ShowcaseErrorCodes.PAYMENT_FAILED);
        }

        // Success - Save Showcase
        LocalDateTime startDate = LocalDateTime.now();
        LocalDateTime endDate = startDate.plusDays(request.days());

        Showcase showcase = showcaseMapper.fromCreateRequest(request, user, listing, showcaseDailyCost, totalCost,
                startDate, endDate);
        Showcase saved = showcaseRepository.save(showcase);
        // Map inside @Transactional while the Hibernate session is open so lazy listing associations initialize safely.
        return Result.success(showcaseMapper.toDto(saved));
    }

    @Cacheable(
            value = "showcase:active:public",
            key = "#page + ':' + #size"
    )
    @Transactional(readOnly = true)
    public CachedPage<ShowcaseDto> getCachedPublicActiveShowcases(int page, int size) {
        return CachedPage.from(getActiveShowcases(page, size, null));
    }

    @Transactional(readOnly = true)
    public Page<ShowcaseDto> getActiveShowcases(int page, int size, Long viewerId) {
        log.info("Fetching active showcases from database | page={}, size={}", page, size);
        Pageable pageable = PageRequests.of(page, size);
        Set<Long> hidden = new HashSet<>(userBlockService.getMutuallyHiddenUserIds(viewerId));
        Page<Showcase> activeShowcases;
        if (hidden.isEmpty()) {
            activeShowcases = showcaseRepository.findActiveShowcasesPage(ShowcaseStatus.ACTIVE,
                    LocalDateTime.now(), pageable);
        } else {
            activeShowcases = showcaseRepository.findActiveShowcasesPageExcludingSellers(hidden, ShowcaseStatus.ACTIVE,
                    LocalDateTime.now(), pageable);
        }
        List<ShowcaseDto> dtoList = showcaseMapper.toDtos(activeShowcases.getContent(), null);


        List<ShowcaseDto> safeDtoList = dtoList.stream()
                .filter(dto -> dto != null && dto.listing() != null && dto.listing().getType() != null)
                .toList();

        if (safeDtoList.size() != dtoList.size()) {
            log.warn("Filtered {} showcase DTO(s) with null listing/type before response",
                    dtoList.size() - safeDtoList.size());
        }

        return new PageImpl<>(safeDtoList, pageable, activeShowcases.getTotalElements());
    }

    @Transactional(readOnly = true)
    public List<ShowcaseDto> getUserShowcases(Long userId) {
        List<Showcase> activeShowcases = showcaseRepository.findByUserIdAndStatusWithListing(userId,
                ShowcaseStatus.ACTIVE);
        return showcaseMapper.toDtos(activeShowcases, userId);
    }

    @CacheEvict(value = "showcase:active:public", allEntries = true)
    public Result<Void> extendShowcase(Long userId, UUID showcaseId, ShowcasePaymentRequest request) {
        Result<Void> daysError = validateShowcaseDays(request.days());
        if (daysError != null) return daysError;

        return showcaseRepository.findByIdWithLock(showcaseId)
                .map(showcase -> performExtension(showcase, userId, request))
                .orElseGet(() -> Result.error(ShowcaseErrorCodes.SHOWCASE_NOT_FOUND));
    }

    private Result<Void> performExtension(Showcase showcase, Long userId, ShowcasePaymentRequest request) {
        if (!showcase.getUser().getId().equals(userId)) {
            return Result.error(ListingErrorCodes.NOT_LISTING_OWNER);
        }

        // The payment and the new end date commit together, so a paid key means the days were already added.
        Optional<PaymentDto> earlierPayment = paymentProcessor.findCompletedPayment(userId, request.idempotencyKey());
        if (earlierPayment.isPresent()) {
            return isChargeFor(earlierPayment.get(), showcase.getListing(), request)
                    ? Result.success()
                    : Result.error(PaymentErrorCodes.IDEMPOTENCY_KEY_CONFLICT);
        }

        Result<Void> validationResult = showcaseValidator.validateIsActive(showcase);
        if (validationResult.isError()) {
            return validationResult.propagateError();
        }

        // Pricing Calculation for extension
        BigDecimal additionalCost = showcasePricingCalculator.totalCost(request.days());

        // Payment Processing for extension
        PaymentRequest paymentRequest = paymentRequestFactory.buildShowcaseExtensionRequest(
                showcase.getUser(), showcase.getListing(), request, additionalCost);

        var paymentResult = paymentProcessor.executeSinglePayment(userId, paymentRequest);
        if (paymentResult.isError()) {
            return Result.error("Payment for extension failed: " + paymentResult.getMessage(),
                    ShowcaseErrorCodes.PAYMENT_FAILED.toString());
        }

        // Success - Update dates and cost
        LocalDateTime newEndDate = showcase.getEndDate().plusDays(request.days());
        showcase.setEndDate(newEndDate);
        showcase.setTotalCost(showcase.getTotalCost().add(additionalCost));

        showcaseRepository.save(showcase);
        log.info("Successfully extended showcase {} by {} days for user {}", showcase.getId(), request.days(), userId);
        return Result.success();
    }

    @CacheEvict(value = "showcase:active:public", allEntries = true)
    public Result<Void> cancelShowcase(Long userId, UUID showcaseId) {
        return showcaseRepository.findById(showcaseId)
                .map(showcase -> {
                    if (!showcase.getUser().getId().equals(userId)) {
                        return Result.<Void>error(ListingErrorCodes.NOT_LISTING_OWNER);
                    }
                    showcase.setStatus(ShowcaseStatus.CANCELLED);
                    showcaseRepository.save(showcase);
                    return Result.<Void>success();
                })
                .orElseGet(() -> Result.error(ShowcaseErrorCodes.SHOWCASE_NOT_FOUND));
    }

    @Transactional
    @CacheEvict(value = "showcase:active:public", allEntries = true)
    public void expireShowcases() {
        List<Showcase> expiredShowcases = showcaseRepository.findByStatusAndEndDateLessThanEqual(
                ShowcaseStatus.ACTIVE, LocalDateTime.now());

        expiredShowcases.forEach(showcase -> showcase.setStatus(ShowcaseStatus.EXPIRED));
        showcaseRepository.saveAll(expiredShowcases);
    }

    public ShowcasePricingDto getShowcasePricingConfig() {
        log.info("Getting showcase pricing configuration");
        return showcaseMapper.toPricingDto(
                showcasePricingCalculator.dailyCost(),
                showcasePricingCalculator.taxPercentage(),
                showcasePricingCalculator.dailyCostWithTax(),
                showcasePricingCalculator.maxDays());
    }

    @Transactional(readOnly = true)
    public Result<List<ShowcaseQuoteDto>> getShowcaseQuotes(Long userId, List<Integer> daysOptions) {
        if (daysOptions == null || daysOptions.isEmpty()) {
            return Result.error(ShowcaseErrorCodes.INVALID_DAYS_COUNT);
        }
        if (daysOptions.stream().anyMatch(Objects::isNull)) {
            return Result.error(ShowcaseErrorCodes.INVALID_DAYS_COUNT);
        }
        List<Integer> durations = daysOptions.stream().distinct().sorted().toList();
        for (Integer days : durations) {
            Result<List<ShowcaseQuoteDto>> daysError = validateShowcaseDays(days);
            if (daysError != null) return daysError;
        }

        List<ShowcaseQuoteDto> quotes = new ArrayList<>();
        for (Integer days : durations) {
            BigDecimal totalCost = showcasePricingCalculator.totalCost(days);
            BalanceCheckDto balance = eWalletService.checkBalance(userId, totalCost);
            quotes.add(new ShowcaseQuoteDto(
                    days,
                    showcasePricingCalculator.dailyCost(),
                    showcasePricingCalculator.taxPercentage(),
                    showcasePricingCalculator.subtotal(days),
                    showcasePricingCalculator.taxAmount(days),
                    totalCost,
                    balance.sufficientBalance(),
                    balance.balanceAfterPayment(),
                    balance.shortfall()));
        }
        return Result.success(quotes);
    }
}
