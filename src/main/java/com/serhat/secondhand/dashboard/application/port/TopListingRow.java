package com.serhat.secondhand.dashboard.application.port;

import java.math.BigDecimal;
import java.util.UUID;

public record TopListingRow(UUID listingId, BigDecimal revenue, long orderCount) {
}
