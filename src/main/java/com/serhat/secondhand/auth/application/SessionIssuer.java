package com.serhat.secondhand.auth.application;

import com.serhat.secondhand.auth.domain.entity.Token;
import com.serhat.secondhand.auth.domain.entity.enums.TokenType;
import com.serhat.secondhand.core.jwt.JwtUtils;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/** Mints an access and refresh token pair and stores the refresh token. The only place that does, for every sign-in way. */
@Component
@RequiredArgsConstructor
public class SessionIssuer {

    private final TokenService tokenService;
    private final JwtUtils jwtUtils;

    public record SessionTokens(String accessToken, String refreshToken) {
    }

    /** A new session with its own token family; sessions on other devices stay signed in. */
    public SessionTokens start(User user, boolean rememberMe) {
        return issue(user, rememberMe, null);
    }

    /** The next pair of a session. The caller has already claimed {@code previous} ({@code claimForRotation}). */
    public SessionTokens rotate(User user, Token previous) {
        return issue(user, previous.isRememberMe(), previous);
    }

    private SessionTokens issue(User user, boolean rememberMe, Token previous) {
        String accessToken = jwtUtils.generateAccessToken(user);
        String refreshToken = jwtUtils.generateRefreshToken(user, rememberMe);
        long lifetimeMs = rememberMe ? jwtUtils.getRememberMeExpiration() : jwtUtils.getRefreshTokenExpiration();
        tokenService.saveToken(refreshToken, TokenType.REFRESH_TOKEN, user,
                LocalDateTime.now().plusSeconds(lifetimeMs / 1000), previous, rememberMe);
        return new SessionTokens(accessToken, refreshToken);
    }
}
