package com.serhat.secondhand.checkout;

import com.serhat.secondhand.cart.repository.CartRepository;
import com.serhat.secondhand.checkout.application.CheckoutPreviewService;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.coupon.dto.CouponPreviewRequest;
import com.serhat.secondhand.offer.application.OfferService;
import com.serhat.secondhand.pricing.application.PricingService;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.user.domain.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.transaction.annotation.Transactional;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CheckoutPreviewServiceTest {

    @Mock private CartRepository cartRepository;
    @Mock private OfferService offerService;
    @Mock private PricingService pricingService;
    @Mock private UserService userService;

    private CheckoutPreviewService checkoutPreviewService;
    private User user;

    @BeforeEach
    void setUp() {
        checkoutPreviewService = new CheckoutPreviewService(cartRepository, offerService, pricingService, userService);
        user = User.builder().id(7L).build();
    }

    /** The preview runs on every cart change; it must not take the lock that checkout needs. */
    @Test
    void preview_readsTheOfferWithoutTheCheckoutLock() {
        UUID offerId = UUID.randomUUID();
        when(userService.findById(7L)).thenReturn(Result.success(user));
        when(cartRepository.findByUserId(7L)).thenReturn(List.of());
        when(offerService.getAcceptedOfferForPreview(7L, offerId)).thenReturn(Result.error("x", "OFFER_EXPIRED"));

        checkoutPreviewService.previewPricing(7L, CouponPreviewRequest.builder().offerId(offerId).build());

        verify(offerService, never()).getAcceptedOfferForCheckout(any(), any());
        assertThat(Arrays.stream(CheckoutPreviewService.class.getMethods())
                .filter(m -> m.getName().equals("previewPricing"))
                .findFirst()
                .orElseThrow()
                .getAnnotation(Transactional.class)
                .readOnly()).isTrue();
    }
}
