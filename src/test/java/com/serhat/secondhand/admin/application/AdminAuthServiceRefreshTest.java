package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.admin.entity.AdminStatus;
import com.serhat.secondhand.admin.entity.AdminToken;
import com.serhat.secondhand.admin.repository.AdminAccountRepository;
import com.serhat.secondhand.admin.repository.AdminTokenRepository;
import com.serhat.secondhand.admin.util.AdminErrorCodes;
import com.serhat.secondhand.auth.application.AccessRevocationService;
import com.serhat.secondhand.auth.application.LoginAttemptService;
import com.serhat.secondhand.auth.domain.entity.enums.TokenStatus;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.core.jwt.JwtUtils;
import com.serhat.secondhand.testsupport.RecordingTransactions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AdminAuthServiceRefreshTest {

    private static final String REFRESH = "admin-refresh";

    private final AdminTokenRepository tokens = mock(AdminTokenRepository.class);
    private final AccessRevocationService revocation = mock(AccessRevocationService.class);
    private final JwtUtils jwtUtils = mock(JwtUtils.class);
    private final RecordingTransactions transactions = new RecordingTransactions();
    private final AdminAccount admin = AdminAccount.builder().id(3L).status(AdminStatus.ACTIVE).build();

    private AdminAuthService service;
    private AdminToken stored;

    @BeforeEach
    void setUp() {
        service = transactions.proxy(new AdminAuthService(mock(AdminAccountRepository.class), tokens,
                mock(AdminAccountService.class), mock(PasswordEncoder.class), jwtUtils,
                mock(LoginAttemptService.class), revocation));
        stored = AdminToken.builder().id(7L).admin(admin).familyId("family")
                .tokenStatus(TokenStatus.ACTIVE).expiresAt(LocalDateTime.now().plusDays(1)).build();
        when(tokens.findByTokenHash(anyString())).thenReturn(Optional.of(stored));
        when(jwtUtils.generateAdminRefreshToken(admin)).thenReturn("next-refresh");
    }

    @Test
    void replayedToken_revokesTheFamilyAndKeepsTheRevocation() {
        stored.setTokenStatus(TokenStatus.REVOKED);

        assertRejected(AdminErrorCodes.ADMIN_REFRESH_TOKEN_REVOKED);

        verify(tokens).revokeFamily("family", TokenStatus.ACTIVE, TokenStatus.REVOKED);
        verify(revocation).revokeAllAdminAccess(3L);
        assertThat(transactions.commits()).isEqualTo(1);
        assertThat(transactions.rollbacks()).isZero();
    }

    @Test
    void expiredToken_keepsItsExpiredStatus() {
        stored.setExpiresAt(LocalDateTime.now().minusMinutes(1));

        assertRejected(AdminErrorCodes.ADMIN_REFRESH_TOKEN_EXPIRED);

        assertThat(stored.getTokenStatus()).isEqualTo(TokenStatus.EXPIRED);
        assertThat(transactions.commits()).isEqualTo(1);
    }

    @Test
    void losingAConcurrentRotation_isRejectedWithoutRevokingTheFamily() {
        when(tokens.revokeIfActive(7L, TokenStatus.ACTIVE, TokenStatus.REVOKED)).thenReturn(0);

        assertRejected(AdminErrorCodes.ADMIN_REFRESH_TOKEN_REVOKED);

        verify(tokens, never()).save(any());
        verify(tokens, never()).revokeFamily(anyString(), any(), any());
        verify(revocation, never()).revokeAllAdminAccess(anyLong());
    }

    @Test
    void activeToken_rotatesWithinTheSameFamily() {
        when(tokens.revokeIfActive(7L, TokenStatus.ACTIVE, TokenStatus.REVOKED)).thenReturn(1);

        assertThat(service.refresh(REFRESH).refreshToken()).isEqualTo("next-refresh");

        verify(tokens).save(org.mockito.ArgumentMatchers.argThat(next -> "family".equals(next.getFamilyId())
                && next.getTokenStatus() == TokenStatus.ACTIVE));
    }

    private void assertRejected(AdminErrorCodes expected) {
        assertThatThrownBy(() -> service.refresh(REFRESH))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(expected.getCode());
    }
}
