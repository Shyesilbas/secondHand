package com.serhat.secondhand.listing.application.common;

import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;
import com.serhat.secondhand.listing.util.ListingErrorCodes;
import com.serhat.secondhand.user.application.UserBlockService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * The one rule for who may open a listing: active and sold listings are public, draft and inactive ones
 * are owner-only, deleted ones are gone for everyone, and a block in either direction hides the listing.
 */
@Component
@RequiredArgsConstructor
public class ListingVisibilityPolicy {

    private final UserBlockService userBlockService;

    public boolean isVisibleTo(Listing listing, Long viewerId) {
        ListingStatus status = listing.getStatus();
        if (status == ListingStatus.DELETED) {
            return false;
        }
        if (status != null && status.isPublicBrowsable()) {
            return true;
        }
        return viewerId != null && listing.getSeller() != null && viewerId.equals(listing.getSeller().getId());
    }

    public boolean isBlockedBetween(Listing listing, Long viewerId) {
        return viewerId != null && listing.getSeller() != null
                && userBlockService.isBlockedEitherWay(viewerId, listing.getSeller().getId());
    }

    /** A hidden listing answers like a missing one, so the response does not reveal that it exists. */
    public void requireVisible(Listing listing, Long viewerId) {
        if (!isVisibleTo(listing, viewerId)) {
            throw new BusinessException(ListingErrorCodes.LISTING_NOT_FOUND);
        }
        requireNotBlocked(listing, viewerId);
    }

    public void requireNotBlocked(Listing listing, Long viewerId) {
        if (isBlockedBetween(listing, viewerId)) {
            throw new BusinessException(ListingErrorCodes.LISTING_ACCESS_DENIED_BLOCKED);
        }
    }
}
