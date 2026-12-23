package com.serhat.secondhand.listing.validation.common;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.listing.domain.entity.Listing;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@RequiredArgsConstructor
public class ListingValidationEngine {

    private final LocationValidator locationValidator;
    private final ListingLocationPolicy listingLocationPolicy;
    private final ListingAttributeValidator attributeValidator;

    public <T extends Listing> Result<Void> cleanupAndValidate(T listing, List<? extends CategorySpecValidator<T>> validators) {
        if (listing == null) {
            return Result.error("Listing is required", "LISTING_REQUIRED");
        }

        // Run structural location validation
        Result<Void> locResult = locationValidator.validate(listing);
        if (locResult != null && locResult.isError()) {
            return locResult;
        }

        // Run business category policy validation
        Result<Void> policyResult = listingLocationPolicy.validate(listing);
        if (policyResult != null && policyResult.isError()) {
            return policyResult;
        }

        List<? extends CategorySpecValidator<T>> specValidators = validators != null ? validators : List.of();

        for (CategorySpecValidator<T> v : specValidators) {
            if (v != null) {
                v.cleanup(listing);
            }
        }

        for (CategorySpecValidator<T> v : specValidators) {
            if (v == null) {
                continue;
            }
            Result<Void> r = v.validate(listing);
            if (r != null && r.isError()) {
                return r;
            }
        }

        attributeValidator.cleanup(listing);
        return attributeValidator.validate(listing);
    }
}
