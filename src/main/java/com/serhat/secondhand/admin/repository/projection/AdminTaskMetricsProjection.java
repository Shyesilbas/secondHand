package com.serhat.secondhand.admin.repository.projection;

import java.math.BigDecimal;

public interface AdminTaskMetricsProjection {
    Long getAdminId();
    Long getAssignedOpen();
    Long getActiveTasks();
    Long getMonthlyClosed();
    Long getTotalClosed();
    BigDecimal getAvgMinutes();
}
