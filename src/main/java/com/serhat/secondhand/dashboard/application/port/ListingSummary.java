package com.serhat.secondhand.dashboard.application.port;

import java.util.UUID;

public record ListingSummary(UUID id, String listingNo, String title, String imageUrl) {
}
