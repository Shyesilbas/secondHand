package com.serhat.secondhand.showcase;

import com.serhat.secondhand.core.config.ShowcaseConfig;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.ewallet.application.EWalletService;
import com.serhat.secondhand.listing.application.common.ListingQueryService;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.payment.application.PaymentProcessor;
import com.serhat.secondhand.payment.application.PaymentRequestFactory;
import com.serhat.secondhand.payment.dto.PaymentDto;
import com.serhat.secondhand.payment.util.PaymentErrorCodes;
import com.serhat.secondhand.showcase.application.ShowcasePricingCalculator;
import com.serhat.secondhand.showcase.application.ShowcaseService;
import com.serhat.secondhand.showcase.dto.ShowcaseDto;
import com.serhat.secondhand.showcase.dto.ShowcasePaymentRequest;
import com.serhat.secondhand.showcase.repository.ShowcaseRepository;
import com.serhat.secondhand.showcase.validator.ShowcaseValidator;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.user.application.PlanValidator;
import com.serhat.secondhand.user.application.UserBlockService;
import com.serhat.secondhand.user.domain.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** A repeated idempotency key gets the earlier result: no second charge and no second benefit. */
class ShowcaseRepeatedPaymentTest {

    private static final long OWNER_ID = 7L;
    private static final String KEY = "key-1";
    private static final LocalDateTime END = LocalDateTime.now().plusDays(3);

    private final UUID listingId = UUID.randomUUID();
    private final UUID showcaseId = UUID.randomUUID();
    private final ShowcaseRepository showcaseRepository = mock(ShowcaseRepository.class);
    private final ShowcaseMapper showcaseMapper = mock(ShowcaseMapper.class);
    private final PaymentProcessor paymentProcessor = mock(PaymentProcessor.class);
    private final ShowcasePaymentRequest request =
            new ShowcasePaymentRequest(listingId, 7, "EWALLET", "123456", true, List.of(), KEY);
    private ShowcaseService service;
    private Showcase showcase;
    private BigDecimal cost;

    @BeforeEach
    void setUp() {
        ShowcaseConfig config = new ShowcaseConfig();
        ShowcaseConfig.Daily daily = new ShowcaseConfig.Daily();
        daily.setCost(new BigDecimal("10.00"));
        ShowcaseConfig.Fee fee = new ShowcaseConfig.Fee();
        fee.setTax(new BigDecimal("18"));
        config.setDaily(daily);
        config.setFee(fee);
        config.setMaxDays(30);
        ShowcasePricingCalculator pricing = new ShowcasePricingCalculator(config);
        cost = pricing.totalCost(7);
        service = new ShowcaseService(config, showcaseRepository, showcaseMapper, mock(ListingQueryService.class),
                paymentProcessor, mock(UserService.class), new ShowcaseValidator(config),
                mock(PaymentRequestFactory.class), mock(PlanValidator.class),
                pricing, mock(EWalletService.class), mock(UserBlockService.class));

        User owner = mock(User.class);
        when(owner.getId()).thenReturn(OWNER_ID);
        Listing listing = mock(Listing.class);
        when(listing.getId()).thenReturn(listingId);
        showcase = Showcase.builder().id(showcaseId).user(owner).listing(listing).status(ShowcaseStatus.ACTIVE)
                .endDate(END).totalCost(BigDecimal.TEN).build();
        when(showcaseRepository.findByIdWithLock(showcaseId)).thenReturn(Optional.of(showcase));
    }

    private void keyWasPaid(UUID forListing, BigDecimal amount) {
        PaymentDto payment = mock(PaymentDto.class);
        when(payment.listingId()).thenReturn(forListing);
        when(payment.amount()).thenReturn(amount);
        when(paymentProcessor.findCompletedPayment(OWNER_ID, KEY)).thenReturn(Optional.of(payment));
    }

    @Test
    void firstExtensionChargesOnceAndAddsTheDays() {
        when(paymentProcessor.executeSinglePayment(anyLong(), any())).thenReturn(Result.success(mock(PaymentDto.class)));

        assertThat(service.extendShowcase(OWNER_ID, showcaseId, request).isSuccess()).isTrue();

        assertThat(showcase.getEndDate()).isEqualTo(END.plusDays(7));
        verify(paymentProcessor).executeSinglePayment(anyLong(), any());
    }

    @Test
    void repeatedExtensionSucceedsWithoutChargeOrExtraDays() {
        keyWasPaid(listingId, cost);

        assertThat(service.extendShowcase(OWNER_ID, showcaseId, request).isSuccess()).isTrue();

        assertThat(showcase.getEndDate()).isEqualTo(END);
        verify(paymentProcessor, never()).executeSinglePayment(anyLong(), any());
    }

    @Test
    void keyOfAnotherPurchaseIsRejected() {
        keyWasPaid(UUID.randomUUID(), cost);

        Result<Void> result = service.extendShowcase(OWNER_ID, showcaseId, request);

        assertThat(result.getErrorCode()).isEqualTo(PaymentErrorCodes.IDEMPOTENCY_KEY_CONFLICT.getCode());
        assertThat(showcase.getEndDate()).isEqualTo(END);
    }

    @Test
    void repeatedCreateReturnsTheRunningShowcase() {
        keyWasPaid(listingId, cost);
        ShowcaseDto dto = ShowcaseDto.builder().id(showcaseId).build();
        when(showcaseRepository.findByUserIdAndStatusWithListing(OWNER_ID, ShowcaseStatus.ACTIVE))
                .thenReturn(List.of(showcase));
        when(showcaseMapper.toDto(showcase)).thenReturn(dto);

        assertThat(service.createShowcase(OWNER_ID, request).getData()).isEqualTo(dto);

        verify(showcaseRepository, never()).save(any());
    }

    @Test
    void oldKeyDoesNotStartANewShowcaseAfterTheFirstOneEnded() {
        keyWasPaid(listingId, cost);

        Result<ShowcaseDto> result = service.createShowcase(OWNER_ID, request);

        assertThat(result.getErrorCode()).isEqualTo(PaymentErrorCodes.IDEMPOTENCY_KEY_CONFLICT.getCode());
        verify(showcaseRepository, never()).save(any());
        verify(paymentProcessor, never()).executeSinglePayment(anyLong(), any());
    }
}
