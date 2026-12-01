package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.user.domain.entity.enums.AccountStatus;
import com.serhat.secondhand.user.domain.entity.enums.UserRole;

import java.time.LocalDateTime;

public record AdminUserSummaryDto(
        Long id,
        String name,
        String surname,
        String email,
        UserRole role,
        AccountStatus accountStatus,
        boolean accountVerified,
        boolean chatRestricted,
        boolean listingRestricted,
        LocalDateTime bannedUntil,
        int warningCount,
        String restrictionReason
) {
}
