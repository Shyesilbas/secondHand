package com.serhat.secondhand.checkout;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.email.application.event.model.EmailLineItem;
import com.serhat.secondhand.email.application.event.model.PaymentSummaryEmailData;
import com.serhat.secondhand.listing.domain.entity.ElectronicListing;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.pricing.dto.PricedCartItemDto;
import com.serhat.secondhand.pricing.dto.PricingResultDto;
import java.util.List;
import java.util.UUID;
import com.serhat.secondhand.cart.repository.CartRepository;
import com.serhat.secondhand.checkout.application.CheckoutPricingContextFactory;
import com.serhat.secondhand.checkout.application.PaymentVerificationMessageBuilder;
import com.serhat.secondhand.core.config.AppConfigProperties;
import com.serhat.secondhand.core.config.ShowcaseConfig;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.listing.application.common.ListingCommandService;
import com.serhat.secondhand.listing.application.common.ListingQueryService;
import com.serhat.secondhand.payment.dto.InitiateVerificationRequest;
import com.serhat.secondhand.payment.entity.PaymentTransactionType;
import com.serhat.secondhand.pricing.application.PricingService;
import com.serhat.secondhand.showcase.application.ShowcasePricingCalculator;
import com.serhat.secondhand.showcase.validator.ShowcaseValidator;
import com.serhat.secondhand.offer.application.OfferService;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.user.domain.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

class PaymentVerificationMessageBuilderTest {

    private final ListingQueryService listingQueryService = mock(ListingQueryService.class);
    private final PricingService pricingService = mock(PricingService.class);
    private ListingCommandService listingCommandService;
    private AppConfigProperties appConfigProperties;
    private PaymentVerificationMessageBuilder builder;
    private final User user = mock(User.class);
    private final UserService userService = mock(UserService.class);

    @BeforeEach
    void setUp() {
        ShowcaseConfig showcaseConfig = new ShowcaseConfig();
        ShowcaseConfig.Daily daily = new ShowcaseConfig.Daily();
        daily.setCost(new BigDecimal("10.00"));
        ShowcaseConfig.Fee fee = new ShowcaseConfig.Fee();
        fee.setTax(new BigDecimal("18"));
        showcaseConfig.setDaily(daily);
        showcaseConfig.setFee(fee);

        listingCommandService = mock(ListingCommandService.class);
        appConfigProperties = new AppConfigProperties();
        appConfigProperties.getMembership().setPremiumPrice(new BigDecimal("149.90"));

        builder = new PaymentVerificationMessageBuilder(listingQueryService, listingCommandService,
                new ShowcasePricingCalculator(showcaseConfig), new ShowcaseValidator(showcaseConfig),
                appConfigProperties,
                new CheckoutPricingContextFactory(mock(CartRepository.class), mock(OfferService.class), pricingService, userService));
        when(userService.findById(any())).thenReturn(Result.success(user));
    }

    private static InitiateVerificationRequest request(PaymentTransactionType type, Integer days) {
        InitiateVerificationRequest req = new InitiateVerificationRequest();
        req.setTransactionType(type);
        req.setDays(days);
        return req;
    }

    @Test
    void showcaseEmail_showsServerComputedTotalForRequestedDays() {
        PaymentSummaryEmailData summary = builder.buildPaymentDetails(user, PaymentTransactionType.SHOWCASE_PAYMENT,
                request(PaymentTransactionType.SHOWCASE_PAYMENT, 7));

        assertThat(summary.total()).isEqualTo("82,60 TRY");
        assertThat(summary.showcaseDays()).isEqualTo(7);
    }

    @Test
    void showcaseEmail_rejectsMissingOrOutOfRangeDays() {
        assertThatThrownBy(() -> builder.buildPaymentDetails(user, PaymentTransactionType.SHOWCASE_PAYMENT,
                request(PaymentTransactionType.SHOWCASE_PAYMENT, null)))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> builder.buildPaymentDetails(user, PaymentTransactionType.SHOWCASE_PAYMENT,
                request(PaymentTransactionType.SHOWCASE_PAYMENT, 31)))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void membershipEmail_showsConfiguredPremiumPrice() {
        PaymentSummaryEmailData summary = builder.buildPaymentDetails(user, PaymentTransactionType.MEMBERSHIP_PAYMENT,
                request(PaymentTransactionType.MEMBERSHIP_PAYMENT, null));

        assertThat(summary.total()).isEqualTo("149,90 TRY");
    }

    @Test
    void listingEmail_usesListingCommandServiceFee() {
        when(listingCommandService.calculateTotalListingFee()).thenReturn(new BigDecimal("59.00"));

        PaymentSummaryEmailData summary = builder.buildPaymentDetails(user, PaymentTransactionType.LISTING_CREATION,
                request(PaymentTransactionType.LISTING_CREATION, null));

        assertThat(summary.total()).isEqualTo("59,00 TRY");
    }

    @Test
    void purchaseEmail_listsCartLinesAndDiscountsWithOneListingQuery() {
        UUID bike = UUID.randomUUID();
        UUID phone = UUID.randomUUID();
        when(pricingService.priceCartForCheckout(any(), any(), any(), any(), any(), any())).thenReturn(Result.success(
                PricingResultDto.builder()
                        .items(List.of(
                                PricedCartItemDto.builder().listingId(bike).quantity(2).netLineTotal(new BigDecimal("900")).build(),
                                PricedCartItemDto.builder().listingId(phone).quantity(1).netLineTotal(new BigDecimal("1100")).build()))
                        .couponCode("YAZ10").couponDiscount(new BigDecimal("100")).campaignDiscount(BigDecimal.ZERO)
                        .total(new BigDecimal("2000")).build()));
        when(listingQueryService.findAllByIds(List.of(bike, phone))).thenReturn(List.of(listing(phone, "Telefon"), listing(bike, "Bisiklet")));

        PaymentSummaryEmailData summary = builder.buildPaymentDetails(user, PaymentTransactionType.ITEM_PURCHASE,
                request(PaymentTransactionType.ITEM_PURCHASE, null));

        assertThat(summary.items()).containsExactly(
                new EmailLineItem("Bisiklet", 2, "900,00 TRY"), new EmailLineItem("Telefon", 1, "1.100,00 TRY"));
        assertThat(summary.couponDiscount()).isEqualTo("100,00 TRY");
        assertThat(summary.campaignDiscount()).isNull();
        assertThat(summary.total()).isEqualTo("2.000,00 TRY");
        verify(listingQueryService, never()).findById(any());
    }

    private static Listing listing(UUID id, String title) {
        Listing listing = new ElectronicListing();
        listing.setId(id);
        listing.setTitle(title);
        return listing;
    }
}
