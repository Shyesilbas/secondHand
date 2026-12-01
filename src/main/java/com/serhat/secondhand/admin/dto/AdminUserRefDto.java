package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.user.domain.entity.enums.AccountStatus;

import java.time.LocalDateTime;

/** A user as a party of a complaint or request: enough to judge standing and to link to the user page. */
public record AdminUserRefDto(
        Long id,
        String email,
        String fullName,
        AccountStatus accountStatus,
        int warningCount,
        boolean restricted,
        LocalDateTime bannedUntil
) {
}
