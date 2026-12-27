package com.serhat.secondhand.cart.api;

import com.serhat.secondhand.cart.application.CartService;
import com.serhat.secondhand.cart.dto.AddToCartRequest;
import com.serhat.secondhand.cart.dto.CartDto;
import com.serhat.secondhand.cart.dto.UpdateCartItemRequest;
import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/cart")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Cart Management", description = "Shopping cart operations")
public class CartController {

    private final CartService cartService;

    @GetMapping
    @Operation(summary = "Get cart items", description = "Get all items in the user's cart with pagination")

    public ResponseEntity<Page<CartDto>> getCartItems(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {

        log.debug("Get cart items request - userId: {}", currentUser.id());
        return ResultResponses.ok(cartService.getCartItems(currentUser.id(), pageable));
    }

    @PostMapping("/items")
    @Operation(summary = "Add item to cart", description = "Add a listing to the user's cart")

    public ResponseEntity<CartDto> addToCart(
            @Valid @RequestBody AddToCartRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {

        log.debug("Add to cart request - userId: {}, listingId: {}",
                currentUser.id(), request.getListingId());
        return ResultResponses.ok(cartService.addToCart(currentUser.id(), request));
    }

    @PutMapping("/items/{listing-id}")
    @Operation(summary = "Update cart item", description = "Update quantity or notes of a cart item")

    public ResponseEntity<CartDto> updateCartItem(
            @PathVariable("listing-id") UUID listingId,
            @Valid @RequestBody UpdateCartItemRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {

        log.debug("Update cart item request - userId: {}, listingId: {}",
                currentUser.id(), listingId);
        return ResultResponses.ok(cartService.updateCartItem(currentUser.id(), listingId, request));
    }

    @DeleteMapping("/items/{listing-id}")
    @Operation(summary = "Remove item from cart", description = "Remove a specific item from the user's cart")

    public ResponseEntity<Map<String, String>> removeFromCart(
            @PathVariable("listing-id") UUID listingId,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {

        log.debug("Remove from cart request - userId: {}, listingId: {}",
                currentUser.id(), listingId);
        return ResultResponses.okWithBody(
                cartService.removeFromCart(currentUser.id(), listingId),
                Map.of("message", "Item removed from cart successfully"));
    }

    @DeleteMapping("/items")
    @Operation(summary = "Clear cart", description = "Remove all items from the user's cart")

    public ResponseEntity<Map<String, String>> clearCart(@AuthenticationPrincipal AuthenticatedUser currentUser) {

        log.debug("Clear cart request - userId: {}", currentUser.id());
        return ResultResponses.okWithBody(
                cartService.clearCart(currentUser.id()),
                Map.of("message", "Cart cleared successfully"));
    }

    @GetMapping("/check/{listing-id}")
    @Operation(summary = "Check if item is in cart", description = "Check if a specific listing is in the user's cart")

    public ResponseEntity<Map<String, Boolean>> isInCart(
            @PathVariable("listing-id") UUID listingId,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {

        log.debug("Check in cart request - userId: {}, listingId: {}",
                currentUser.id(), listingId);
        Boolean inCart = ResultResponses.unwrap(cartService.isInCart(currentUser.id(), listingId));
        return ResponseEntity.ok(Map.of("inCart", inCart));
    }
}
