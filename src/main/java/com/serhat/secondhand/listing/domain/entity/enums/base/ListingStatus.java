package com.serhat.secondhand.listing.domain.entity.enums.base;

import lombok.Getter;

import java.util.Set;

@Getter
public enum ListingStatus {
    ACTIVE("Active"),
    INACTIVE("Inactive"),
    DRAFT("Draft"),
    SOLD("Sold"),
    DELETED("Deleted");

    /** Statuses anyone may browse; draft, inactive and deleted listings stay owner-only. */
    public static final Set<ListingStatus> PUBLIC_BROWSABLE = Set.of(ACTIVE, SOLD);

    private final String label;

    ListingStatus(String label) {
        this.label = label;
    }

    public boolean isPublicBrowsable() {
        return PUBLIC_BROWSABLE.contains(this);
    }
}
