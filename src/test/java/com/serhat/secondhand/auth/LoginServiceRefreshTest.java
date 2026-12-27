package com.serhat.secondhand.auth;

import com.serhat.secondhand.auth.application.SessionIssuer;
import com.serhat.secondhand.auth.application.AccessRevocationService;
import com.serhat.secondhand.auth.application.LoginAttemptService;
import com.serhat.secondhand.auth.application.LoginService;
import com.serhat.secondhand.auth.application.TokenService;
import com.serhat.secondhand.auth.domain.entity.Token;
import com.serhat.secondhand.auth.domain.exception.AccountNotActiveException;
import com.serhat.secondhand.auth.domain.exception.InvalidRefreshTokenException;
import com.serhat.secondhand.core.jwt.JwtUtils;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.entity.enums.AccountStatus;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class LoginServiceRefreshTest {

    private static final String REFRESH = "refresh-token";
    private static final String EMAIL = "a@b.com";

    private final UserService userService = mock(UserService.class);
    private final TokenService tokenService = mock(TokenService.class);
    private final JwtUtils jwtUtils = mock(JwtUtils.class);
    private final AccessRevocationService accessRevocation = mock(AccessRevocationService.class);
    private LoginService service;
    private User user;

    @BeforeEach
    void setUp() {
        service = new LoginService(mock(AuthenticationManager.class), userService, tokenService, accessRevocation, jwtUtils,
                mock(LoginAttemptService.class), new SessionIssuer(tokenService, jwtUtils));
        user = new User();
        user.setId(1L);
        user.setEmail(EMAIL);
        when(jwtUtils.extractRefreshTokenSubject(REFRESH)).thenReturn(EMAIL);
        when(jwtUtils.isTokenValid(REFRESH, user)).thenReturn(true);
        when(tokenService.isTokenValid(REFRESH)).thenReturn(true);
        Token stored = new Token();
        stored.setUser(user);
        when(tokenService.findByToken(REFRESH)).thenReturn(Optional.of(stored));
    }

    /** User 1 changed their email and user 2 registered with the old one; user 1's token still names it. */
    @Test
    void refresh_neverOpensTheAccountThatNowOwnsTheTokensEmail() {
        User newOwner = new User();
        newOwner.setId(2L);
        newOwner.setEmail(EMAIL);
        newOwner.setAccountStatus(AccountStatus.ACTIVE);
        when(userService.findByEmail(EMAIL)).thenReturn(Result.success(newOwner));
        when(jwtUtils.isTokenValid(REFRESH, newOwner)).thenReturn(true);
        user.setEmail("changed@b.com");
        user.setAccountStatus(AccountStatus.ACTIVE);
        when(jwtUtils.isTokenValid(REFRESH, user)).thenReturn(false);
        when(tokenService.claimForRotation(any())).thenReturn(true);

        assertThatThrownBy(() -> service.refreshToken(REFRESH))
                .isInstanceOf(InvalidRefreshTokenException.class);
        verify(jwtUtils, never()).generateAccessToken(any());
        verify(tokenService, never()).saveToken(any(), any(), any(), any(), any(), anyBoolean());
    }

    @Test
    void refresh_forBlockedAccount_isRejectedWithoutIssuingTokens() {
        user.setAccountStatus(AccountStatus.BLOCKED);

        assertThatThrownBy(() -> service.refreshToken(REFRESH))
                .isInstanceOf(AccountNotActiveException.class);
        verify(jwtUtils, never()).generateAccessToken(any());
        verify(tokenService, never()).saveToken(any(), any(), any(), any(), any(), anyBoolean());
        verify(tokenService, never()).revokeToken(any());
    }

    @Test
    void refresh_forActiveAccount_rotatesTokens() {
        user.setAccountStatus(AccountStatus.ACTIVE);
        when(jwtUtils.generateAccessToken(user)).thenReturn("access");
        when(jwtUtils.generateRefreshToken(user, false)).thenReturn("new-refresh");

        when(tokenService.claimForRotation(any())).thenReturn(true);

        assertThat(service.refreshToken(REFRESH).getAccessToken()).isEqualTo("access");
        verify(tokenService).claimForRotation(any());
        verify(tokenService).saveToken(any(), any(), any(), any(), any(), anyBoolean());
    }

    @Test
    void refresh_losingConcurrentRotation_isRejectedWithoutIssuingTokens() {
        user.setAccountStatus(AccountStatus.ACTIVE);
        when(tokenService.claimForRotation(any())).thenReturn(false);

        assertThatThrownBy(() -> service.refreshToken(REFRESH))
                .isInstanceOf(InvalidRefreshTokenException.class);
        verify(jwtUtils, never()).generateAccessToken(any());
        verify(tokenService, never()).saveToken(any(), any(), any(), any(), any(), anyBoolean());
    }

    @Test
    void refresh_tokenFamilyRevocation_isNotRolledBackByInvalidRefreshTokenException() throws NoSuchMethodException {
        Transactional transactional = LoginService.class.getMethod("refreshToken", String.class)
                .getAnnotation(Transactional.class);

        assertThat(transactional.noRollbackFor()).contains(InvalidRefreshTokenException.class);
    }

    /** "Sign out everywhere" must also stop access tokens that are already on other devices. */
    @Test
    void revokeAllSessions_cutsOffIssuedAccessTokens() {
        when(userService.findByEmail(EMAIL)).thenReturn(Result.success(user));

        service.revokeAllSessions(new UsernamePasswordAuthenticationToken(user, null), null);

        verify(accessRevocation).revokeAllAccess(user);
    }
}
