package com.serhat.secondhand.user.domain.entity.enums;

import java.util.EnumSet;
import java.util.Set;

/** Who created a {@code UserSanction}: an admin by hand, a complaint decision, or the V69 backfill. */
public enum SanctionSource {
    ADMIN,
    COMPLAINT,
    LEGACY;

    /**
     * Sources whose running sanction cancels the seller's unshipped single-seller cargo sales. Complaint bans
     * (temporary or permanent) and backfilled bans always did; an admin action restriction does not, an admin
     * account block is caught by {@code AccountStatus.BLOCKED}.
     */
    public static final Set<SanctionSource> CANCELS_OPEN_SALES = EnumSet.of(COMPLAINT, LEGACY);
}
