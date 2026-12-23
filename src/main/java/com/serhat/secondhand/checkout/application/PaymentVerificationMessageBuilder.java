package com.serhat.secondhand.checkout.application;

import com.serhat.secondhand.pricing.dto.PricedCartItemDto;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.email.application.event.model.PaymentSummaryEmailData;
import com.serhat.secondhand.email.application.event.model.EmailLineItem;
import com.serhat.secondhand.email.application.EmailFormats;
import com.serhat.secondhand.cart.entity.Cart;
import com.serhat.secondhand.cart.repository.CartRepository;
import com.serhat.secondhand.core.config.AppConfigProperties;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.listing.application.common.ListingCommandService;
import com.serhat.secondhand.listing.application.common.ListingQueryService;
import com.serhat.secondhand.payment.dto.InitiateVerificationRequest;
import com.serhat.secondhand.payment.entity.PaymentTransactionType;
import com.serhat.secondhand.pricing.application.IPricingService;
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

@Service
@RequiredArgsConstructor
public class PaymentVerificationMessageBuilder {

    private final ListingQueryService listingService;
    private final ListingCommandService listingCommandService;
    private final ShowcasePricingCalculator showcasePricingCalculator;
    private final ShowcaseValidator showcaseValidator;
    private final AppConfigProperties appConfigProperties;
    private final IPricingService pricingService;
    private final CheckoutPricingContextFactory checkoutPricingContextFactory;
    private final CartRepository cartRepository;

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

    private PricingResultDto price(User user, InitiateVerificationRequest req) {
        String couponCode = req != null ? req.getCouponCode() : null;

        if (req != null && req.getOfferId() != null) {
            com.serhat.secondhand.order.dto.CheckoutRequest syntheticRequest = com.serhat.secondhand.order.dto.CheckoutRequest
                    .builder()
                    .offerId(req.getOfferId())
                    .couponCode(couponCode)
                    .build();

            Result<CheckoutPricingContextFactory.CheckoutPricingContext> contextResult = checkoutPricingContextFactory
                    .build(user.getId(), syntheticRequest);

            if (contextResult.isError()) {
                throw new BusinessException(contextResult.getMessage(),
                        org.springframework.http.HttpStatus.BAD_REQUEST, contextResult.getErrorCode());
            }

            return contextResult.getData().pricing();
        }
        List<Cart> cartItems = cartRepository.findByUserIdWithListing(user.getId());
        List<Cart> effectiveCartItems = checkoutPricingContextFactory.buildEffectiveCartItems(cartItems, null,
                user);
        Result<PricingResultDto> pricingResult = pricingService.priceCartForCheckout(
                user, effectiveCartItems, couponCode, null, null, null);
        if (pricingResult.isError()) {
            throw new BusinessException(pricingResult.getMessage(),
                    org.springframework.http.HttpStatus.BAD_REQUEST, pricingResult.getErrorCode());
        }
        return pricingResult.getData();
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
            throw new BusinessException(com.serhat.secondhand.showcase.ShowcaseErrorCodes.INVALID_DAYS_COUNT);
        }
        return days;
    }
}
