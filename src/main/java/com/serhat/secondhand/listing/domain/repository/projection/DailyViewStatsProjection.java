package com.serhat.secondhand.listing.domain.repository.projection;

import java.time.LocalDate;

public interface DailyViewStatsProjection {
    Long getTotalViews();
    Long getUniqueViews();
    LocalDate getViewDate();
    Long getDailyCount();
}
