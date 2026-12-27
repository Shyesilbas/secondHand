package com.serhat.secondhand.core.security;

import com.serhat.secondhand.core.config.CookieConfig;
import com.serhat.secondhand.core.config.JwtConfig;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.Optional;
import java.util.stream.Collectors;

@Component
@Slf4j
@RequiredArgsConstructor
public class CookieUtils {

    private final CookieConfig cookieConfig;
    private final JwtConfig jwtConfig;

    public static final String ACCESS_TOKEN_COOKIE = "sh_at";
    public static final String REFRESH_TOKEN_COOKIE = "sh_rt";
    public static final String ADMIN_ACCESS_TOKEN_COOKIE = "sh_admin_at";
    public static final String ADMIN_REFRESH_TOKEN_COOKIE = "sh_admin_rt";
    /** Only AuthController's refresh and logout read the refresh token, so it is not sent with other requests. */
    public static final String REFRESH_TOKEN_COOKIE_PATH = "/api/v1/auth";
    public static final String ADMIN_ACCESS_TOKEN_COOKIE_PATH = "/api/v1/admin";
    public static final String ADMIN_REFRESH_TOKEN_COOKIE_PATH = "/api/v1/admin/auth";
    /** Path used before REFRESH_TOKEN_COOKIE_PATH; still expired so old browser sessions do not keep a stale copy. */
    static final String LEGACY_REFRESH_TOKEN_COOKIE_PATH = "/";

    public void setAccessTokenCookie(HttpServletResponse response, String token) {
        long accessTokenMaxAge = jwtConfig.getAccessToken().getExpiration() / 1000;
        addCookie(response, ACCESS_TOKEN_COOKIE, token, accessTokenMaxAge, "/");
        log.debug("Access token cookie set with SameSite={}, maxAge={}s", cookieConfig.getSameSite(), accessTokenMaxAge);
    }

    public void setRefreshTokenCookie(HttpServletResponse response, String token) {
        setRefreshTokenCookie(response, token, false);
    }

    public void setRefreshTokenCookie(HttpServletResponse response, String token, boolean rememberMe) {
        long expirationMs = rememberMe ? jwtConfig.getRefreshToken().getRememberMeExpiration() : jwtConfig.getRefreshToken().getExpiration();
        long refreshTokenMaxAge = expirationMs / 1000;
        clearCookie(response, REFRESH_TOKEN_COOKIE, LEGACY_REFRESH_TOKEN_COOKIE_PATH);
        addCookie(response, REFRESH_TOKEN_COOKIE, token, refreshTokenMaxAge, REFRESH_TOKEN_COOKIE_PATH);
        log.debug("Refresh token cookie set with SameSite={}, maxAge={}s, rememberMe={}", cookieConfig.getSameSite(), refreshTokenMaxAge, rememberMe);
    }

    public Optional<String> getAccessTokenFromCookies(HttpServletRequest request) {
        return getCookieValue(request, ACCESS_TOKEN_COOKIE);
    }

    public Optional<String> getRefreshTokenFromCookies(HttpServletRequest request) {
        return getCookieValue(request, REFRESH_TOKEN_COOKIE);
    }

    public void clearAuthCookies(HttpServletResponse response) {
        clearCookie(response, ACCESS_TOKEN_COOKIE, "/");
        clearCookie(response, REFRESH_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE_PATH);
        clearCookie(response, REFRESH_TOKEN_COOKIE, LEGACY_REFRESH_TOKEN_COOKIE_PATH);
        log.debug("Authentication cookies cleared");
    }

    public void setAdminAccessTokenCookie(HttpServletResponse response, String token) {
        long maxAge = jwtConfig.getAccessToken().getExpiration() / 1000;
        addCookie(response, ADMIN_ACCESS_TOKEN_COOKIE, token, maxAge, ADMIN_ACCESS_TOKEN_COOKIE_PATH);
    }

    public void setAdminRefreshTokenCookie(HttpServletResponse response, String token) {
        long maxAge = jwtConfig.getRefreshToken().getExpiration() / 1000;
        addCookie(response, ADMIN_REFRESH_TOKEN_COOKIE, token, maxAge, ADMIN_REFRESH_TOKEN_COOKIE_PATH);
    }

    public Optional<String> getAdminAccessTokenFromCookies(HttpServletRequest request) {
        return getCookieValue(request, ADMIN_ACCESS_TOKEN_COOKIE);
    }

    public Optional<String> getAdminRefreshTokenFromCookies(HttpServletRequest request) {
        return getCookieValue(request, ADMIN_REFRESH_TOKEN_COOKIE);
    }

    public void clearAdminAuthCookies(HttpServletResponse response) {
        clearCookie(response, ADMIN_ACCESS_TOKEN_COOKIE, ADMIN_ACCESS_TOKEN_COOKIE_PATH);
        clearCookie(response, ADMIN_REFRESH_TOKEN_COOKIE, ADMIN_REFRESH_TOKEN_COOKIE_PATH);
        log.debug("Admin authentication cookies cleared");
    }

    private void addCookie(HttpServletResponse response, String name, String value, long maxAgeSeconds, String path) {
        ResponseCookie.ResponseCookieBuilder builder = ResponseCookie.from(name, value)
                .httpOnly(true)
                .secure(cookieConfig.isSecure())
                .maxAge(maxAgeSeconds)
                .path(path)
                .sameSite(cookieConfig.getSameSite());

        if (!cookieConfig.getDomain().equals("localhost") && !cookieConfig.getDomain().equals("127.0.0.1")) {
            builder.domain(cookieConfig.getDomain());
            log.debug("Cookie domain set to: {}", cookieConfig.getDomain());
        } else {
            log.debug("Cookie domain not set for localhost/127.0.0.1");
        }

        response.addHeader(HttpHeaders.SET_COOKIE, builder.build().toString());
    }

    private Optional<String> getCookieValue(HttpServletRequest request, String cookieName) {
        if (request.getCookies() == null) {
            log.debug("No cookies found in request for cookie: {}", cookieName);
            return Optional.empty();
        }

        log.debug("Looking for cookie '{}' among {} cookies", cookieName, request.getCookies().length);

        if (log.isDebugEnabled()) {
            String allCookieNames = Arrays.stream(request.getCookies())
                    .map(Cookie::getName)
                    .collect(Collectors.joining(", "));
            log.debug("Available cookies: [{}]", allCookieNames);
        }

        Optional<String> result = Arrays.stream(request.getCookies())
                .filter(cookie -> cookieName.equals(cookie.getName()))
                .map(Cookie::getValue)
                .filter(value -> value != null && !value.trim().isEmpty())
                .findFirst();

        if (result.isPresent()) {
            log.debug("Found cookie '{}' with value length: {}", cookieName, result.get().length());
        } else {
            log.debug("Cookie '{}' not found or empty", cookieName);
        }

        return result;
    }

    private void clearCookie(HttpServletResponse response, String cookieName, String path) {
        addCookie(response, cookieName, "", 0, path);
        log.debug("Cookie '{}' cleared with path '{}'", cookieName, path);
    }
}
