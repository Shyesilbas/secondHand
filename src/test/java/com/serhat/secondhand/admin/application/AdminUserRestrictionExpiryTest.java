package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.dto.AdminUserSummaryDto;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.entity.enums.AccountStatus;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;

class AdminUserRestrictionExpiryTest {

    @Test
    void expiredTemporaryBanIsNotShownAsRestrictedInAdminDto() {
        User expired = User.builder()
                .id(10L)
                .email("expired@secondhand.local")
                .accountStatus(AccountStatus.ACTIVE)
                .chatRestricted(true)
                .listingRestricted(true)
                .bannedUntil(LocalDateTime.now().minusHours(2))
                .restrictionReason("Old 7-day ban")
                .build();

        AdminUserSummaryDto dto = AdminUserService.toDto(expired);

        assertThat(dto.chatRestricted()).isFalse();
        assertThat(dto.listingRestricted()).isFalse();
        assertThat(dto.bannedUntil()).isNull();
        assertThat(dto.restrictionReason()).isNull();
    }

    @Test
    void activeTemporaryBanRemainsShownAsRestrictedInAdminDto() {
        LocalDateTime until = LocalDateTime.now().plusDays(3);
        User active = User.builder()
                .id(11L)
                .email("active-ban@secondhand.local")
                .accountStatus(AccountStatus.ACTIVE)
                .chatRestricted(true)
                .listingRestricted(true)
                .bannedUntil(until)
                .restrictionReason("Active 7-day ban")
                .build();

        AdminUserSummaryDto dto = AdminUserService.toDto(active);

        assertThat(dto.chatRestricted()).isTrue();
        assertThat(dto.listingRestricted()).isTrue();
        assertThat(dto.bannedUntil()).isEqualTo(until);
        assertThat(dto.restrictionReason()).isEqualTo("Active 7-day ban");
    }
}
