package com.serhat.secondhand.listing.application.category;

import com.serhat.secondhand.user.application.UserRestrictionService;
import com.serhat.secondhand.user.domain.entity.enums.RestrictedAction;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.listing.application.common.ListingValidationService;
import com.serhat.secondhand.listing.application.common.ListingVisibilityPolicy;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;
import com.serhat.secondhand.listing.domain.mapper.ListingMapper;
import com.serhat.secondhand.listing.util.ListingErrorCodes;
import com.serhat.secondhand.listing.validation.common.ListingValidationEngine;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.inventory.application.InventoryService;
import lombok.extern.slf4j.Slf4j;

import java.util.Optional;
import java.util.UUID;
import java.util.function.BiConsumer;
import java.util.function.Function;
import org.springframework.beans.factory.annotation.Autowired;

@Slf4j
public abstract class AbstractListingService<T extends Listing, C> {

    protected final UserService userService;
    protected final ListingValidationService listingValidationService;
    protected final ListingMapper listingMapper;
    protected final ListingValidationEngine listingValidationEngine;
    protected final InventoryService inventoryService;

    // Setter injection so the six vertical services keep their constructors.
    protected UserRestrictionService userRestrictionService;

    @Autowired
    public void setUserRestrictionService(UserRestrictionService userRestrictionService) {
        this.userRestrictionService = userRestrictionService;
    }

    protected ListingVisibilityPolicy visibilityPolicy;

    @Autowired
    public void setVisibilityPolicy(ListingVisibilityPolicy visibilityPolicy) {
        this.visibilityPolicy = visibilityPolicy;
    }

    protected AbstractListingService(
            UserService userService,
            ListingValidationService listingValidationService,
            ListingMapper listingMapper,
            ListingValidationEngine listingValidationEngine,
            InventoryService inventoryService) {
        this.userService = userService;
        this.listingValidationService = listingValidationService;
        this.listingMapper = listingMapper;
        this.listingValidationEngine = listingValidationEngine;
        this.inventoryService = inventoryService;
    }

    /**
     * Shared creation pipeline of the six verticals. Must run inside the calling {@code createXxxListing}
     * method's {@code @Transactional} and {@code @CacheEvict} (a self-call bypasses Spring AOP proxies).
     */
    public Result<UUID> createListing(C request, Long sellerId) {
        log.info("Creating {} listing for sellerId: {}", getListingType(), sellerId);

        Result<Void> restriction = userRestrictionService.check(sellerId, RestrictedAction.CREATE_LISTING);
        if (restriction.isError()) {
            return restriction.propagateError();
        }

        Result<User> sellerResult = userService.findById(sellerId);
        if (sellerResult.isError()) {
            return sellerResult.propagateError();
        }
        User seller = sellerResult.getData();

        T entity = mapRequestToEntity(request);

        if (requiresQuantityValidation()) {
            Integer q = extractQuantity(request);
            Result<Void> quantityResult = validateQuantity(q);
            if (quantityResult.isError()) {
                return quantityResult.propagateError();
            }
        }

        Result<?> resolutionResult = resolveEntities(request);
        if (resolutionResult.isError()) {
            return resolutionResult.propagateError();
        }

        applyResolution(entity, resolutionResult.getData());
        entity.setSeller(seller);

        Result<Void> preprocessResult = preProcess(entity, request);
        if (preprocessResult.isError()) {
            return preprocessResult.propagateError();
        }

        Result<Void> validationResult = validate(entity);
        if (validationResult.isError()) {
            return validationResult.propagateError();
        }

        T saved = save(entity);
        Integer initialQty = extractQuantity(request);
        inventoryService.createInventory(saved.getId(), initialQty != null ? initialQty : 1);
        log.info("{} listing created: {}", getListingType(), saved.getId());
        return Result.success(saved.getId());
    }

    // ── Convenience delegates used by the update pipeline ──

    public Result<Void> validateOwnership(UUID listingId, Long userId) {
        return listingValidationService.validateOwnership(listingId, userId);
    }

    public Result<Void> applyQuantityUpdate(Listing listing, Optional<Integer> quantity) {
        if (quantity.isPresent()) {
            try {
                inventoryService.updateQuantity(listing.getId(), quantity.get());
                return Result.success();
            } catch (BusinessException e) {
                return Result.error(e.getMessage(), e.getErrorCode());
            }
        }
        return Result.success();
    }

    // ── Abstract template methods ──

    protected abstract String getListingType();

    protected abstract T mapRequestToEntity(C request);

    protected abstract Result<?> resolveEntities(C request);

    protected abstract void applyResolution(T entity, Object resolution);

    protected abstract Result<Void> validate(T entity);

    protected abstract T save(T entity);

    protected abstract Integer extractQuantity(C request);

    protected boolean requiresQuantityValidation() {
        return false;
    }

    protected Result<Void> validateQuantity(Integer quantity) {
        if (quantity == null || quantity < 1) {
            return Result.error("Invalid quantity for " + getListingType().toLowerCase() + " listing",
                    ListingErrorCodes.INVALID_QUANTITY.toString());
        }
        return Result.success();
    }

    protected Result<Void> preProcess(T entity, C request) {
        return Result.success();
    }

    /**
     * The one update pipeline of the six verticals:
     * ownership -> find -> editable check -> quantity -> resolver -> mapper -> validator -> save.
     *
     * <p>The entity is managed, so everything the resolver and the mapper write is flushed on commit even
     * without a save. Must run inside the transaction of the calling {@code updateXxx} method (a self-call
     * opens none of its own): that method returns the error, so {@code ResultRollbackAspect} rolls back.
     *
     * @param quantity      new stock, or {@code Optional.empty()} when the vertical has none
     * @param resolverApply updates the entity's catalog references (brand, type, ...)
     * @param mapperUpdate  applies the scalar fields of the request
     * @param validator     runs the vertical's spec validators
     */
    protected <U> Result<Void> standardUpdate(
            UUID id,
            U request,
            Long currentUserId,
            Optional<Integer> quantity,
            Function<UUID, Optional<T>> finder,
            Function<T, Result<Void>> resolverApply,
            BiConsumer<T, U> mapperUpdate,
            Function<T, Result<Void>> validator) {

        log.info("Updating {} listing: {} by user: {}", getListingType(), id, currentUserId);

        Result<Void> ownershipResult = validateOwnership(id, currentUserId);
        if (ownershipResult.isError()) return ownershipResult;

        Optional<T> existingOpt = finder.apply(id);
        if (existingOpt.isEmpty()) {
            return Result.error(ListingErrorCodes.LISTING_NOT_FOUND);
        }

        T existing = existingOpt.get();

        if (!existing.isEditable()) {
            return Result.error(ListingErrorCodes.INVALID_LISTING_STATUS);
        }

        Result<Void> quantityResult = applyQuantityUpdate(existing, quantity);
        if (quantityResult.isError()) return quantityResult;

        Result<Void> resolveResult = resolverApply.apply(existing);
        if (resolveResult.isError()) return resolveResult;

        mapperUpdate.accept(existing, request);

        Result<Void> validationResult = validator.apply(existing);
        if (validationResult.isError()) return validationResult;

        save(existing);
        log.info("{} listing updated: {}", getListingType(), existing.getId());
        return Result.success();
    }

    /** Category detail for a viewer (null = guest); same visibility rule as {@code GET /listings/{id}}. */
    protected T requireVisible(Optional<T> listing, Long viewerId) {
        T found = listing.orElseThrow(() -> new BusinessException(ListingErrorCodes.LISTING_NOT_FOUND));
        visibilityPolicy.requireVisible(found, viewerId);
        return found;
    }
}
