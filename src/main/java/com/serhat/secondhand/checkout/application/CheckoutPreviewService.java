package com.serhat.secondhand.checkout.application;

import com.serhat.secondhand.cart.entity.Cart;
import com.serhat.secondhand.cart.repository.CartRepository;
import com.serhat.secondhand.coupon.dto.CouponPreviewRequest;
import com.serhat.secondhand.offer.application.OfferService;
import com.serhat.secondhand.offer.entity.Offer;
import com.serhat.secondhand.pricing.application.PricingService;
import com.serhat.secondhand.pricing.dto.PricingResultDto;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/** Read-only checkout pricing preview with cart items, an optional accepted offer and a coupon code. */
@Service
@RequiredArgsConstructor
public class CheckoutPreviewService {

    private final CartRepository cartRepository;
    private final OfferService offerService;
    private final PricingService pricingService;
    private final UserService userService;

    /** Read only: checkout takes the offer lock and checks everything again. */
    @Transactional(readOnly = true)
    public PricingResultDto previewPricing(Long userId, CouponPreviewRequest request) {
        var userResult = userService.findById(userId);
        if (userResult.isError()) return null;

        User user = userResult.getData();
        var cartItems = cartRepository.findByUserId(userId);

        Offer acceptedOffer = null;
        List<Cart> effectiveCartItems = cartItems;

        if (request != null && request.getOfferId() != null) {
            var offerResult = offerService.getAcceptedOfferForPreview(userId, request.getOfferId());
            if (offerResult.isSuccess()) {
                acceptedOffer = offerResult.getData();
                effectiveCartItems = CheckoutPricingContextFactory.buildEffectiveCartItems(cartItems, acceptedOffer, user);
            }
        }

        String couponCode = request != null ? request.getCouponCode() : null;

        if (acceptedOffer != null) {
            return pricingService.priceCart(
                    user,
                    effectiveCartItems,
                    couponCode,
                    acceptedOffer.getListing().getId(),
                    acceptedOffer.getQuantity(),
                    acceptedOffer.getTotalPrice()
            );
        }
        return pricingService.priceCart(user, effectiveCartItems, couponCode);
    }
}
