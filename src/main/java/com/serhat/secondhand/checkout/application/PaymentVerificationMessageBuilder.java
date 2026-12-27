package com.serhat.secondhand.checkout.application;

import org.springframework.http.HttpStatus;
import com.serhat.secondhand.order.dto.CheckoutRequest;
import com.serhat.secondhand.pricing.dto.PricedCartItemDto;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.email.application.event.model.PaymentSummaryEmailData;
import com.serhat.secondhand.email.application.event.model.EmailLineItem;
import com.serhat.secondhand.email.application.EmailFormats;
import com.serhat.secondhand.core.config.AppConfigProperties;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.listing.application.common.ListingCommandService;
import com.serhat.secondhand.listing.application.common.ListingQueryService;
import com.serhat.secondhand.payment.dto.InitiateVerificationRequest;
import com.serhat.secondhand.payment.entity.PaymentTransactionType;
import com.serhat.secondhand.pricing.dto.PricingResultDto;
import com.serhat.secondhand.showcase.application.ShowcasePricingCalculator;
import com.serhat.secondhand.showcase.validator.ShowcaseValidator;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import com.serhat.secondhand.showcase.ShowcaseErrorCodes;

@Service
@RequiredArgsConstructor
public class PaymentVerificationMessageBuilder {

    private final ListingQueryService listingService;
    private final ListingCommandService listingCommandService;
    private final ShowcasePricingCalculator showcasePricingCalculator;
    private final ShowcaseValidator showcaseValidator;
    private final AppConfigProperties appConfigProperties;
    private final CheckoutPricingContextFactory checkoutPricingContextFactory;

    /** What the code will pay for; the amount is always the one the backend computes for the transaction type. */
    public PaymentSummaryEmailData buildPaymentDetails(User user, PaymentTransactionType type, InitiateVerificationRequest req) {
        var summary = PaymentSummaryEmailData.builder()
                .transactionType(type)
                .items(List.of())
                .date(EmailFormats.dateTime(LocalDateTime.now()));
        switch (type) {
            case ITEM_PURCHASE -> addCart(summary, price(user, req));
            case LISTING_CREATION -> summary
                    .listingTitle(listingTitle(req))
                    .total(EmailFormats.money(listingCommandService.calculateTotalListingFee()));
            case SHOWCASE_PAYMENT -> {
                int days = requireValidShowcaseDays(req);
                summary.listingTitle(listingTitle(req))
                        .showcaseDays(days)
                        .total(EmailFormats.money(showcasePricingCalculator.totalCost(days)));
            }
            case MEMBERSHIP_PAYMENT -> summary.total(
                    EmailFormats.money(appConfigProperties.getMembership().getPremiumPrice()));
            default -> {
                // Other transaction types do not start an OTP from the client; no amount is shown.
            }
        }
        return summary.build();
    }

    /** Same pricing as the checkout itself, so the code always names the amount that will be charged. */
    private PricingResultDto price(User user, InitiateVerificationRequest req) {
        CheckoutRequest checkout = CheckoutRequest.builder()
                .offerId(req != null ? req.getOfferId() : null)
                .couponCode(req != null ? req.getCouponCode() : null)
                .build();
        Result<CheckoutPricingContextFactory.CheckoutPricingContext> context =
                checkoutPricingContextFactory.build(user.getId(), checkout);
        if (context.isError()) {
            throw new BusinessException(context.getMessage(), HttpStatus.BAD_REQUEST, context.getErrorCode());
        }
        return context.getData().pricing();
    }

    private void addCart(PaymentSummaryEmailData.PaymentSummaryEmailDataBuilder summary, PricingResultDto pricing) {
        Map<UUID, String> titles = listingService.findAllByIds(
                        pricing.getItems().stream().map(PricedCartItemDto::getListingId).toList()).stream()
                .collect(Collectors.toMap(Listing::getId, Listing::getTitle));
        summary.items(pricing.getItems().stream()
                        .map(item -> new EmailLineItem(titles.get(item.getListingId()), item.getQuantity(),
                                EmailFormats.money(item.getNetLineTotal())))
                        .toList())
                .couponCode(pricing.getCouponCode())
                .couponDiscount(discount(pricing.getCouponDiscount()))
                .campaignDiscount(discount(pricing.getCampaignDiscount()))
                .total(EmailFormats.money(pricing.getTotal()));
    }

    private static String discount(BigDecimal amount) {
        return amount == null || amount.signum() <= 0 ? null : EmailFormats.money(amount);
    }

    private String listingTitle(InitiateVerificationRequest req) {
        return req == null || req.getListingId() == null ? null
                : listingService.findById(req.getListingId()).map(Listing::getTitle).orElse(null);
    }

    private int requireValidShowcaseDays(InitiateVerificationRequest req) {
        Integer days = req != null ? req.getDays() : null;
        if (days == null || showcaseValidator.validateDaysCount(days).isError()) {
            throw new BusinessException(ShowcaseErrorCodes.INVALID_DAYS_COUNT);
        }
        return days;
    }
}
