package com.serhat.secondhand.core.security;

import com.serhat.secondhand.core.config.CookieConfig;
import com.serhat.secondhand.core.config.JwtConfig;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.Optional;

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
        int accessTokenMaxAge = (int) (jwtConfig.getAccessToken().getExpiration() / 1000);
        Cookie cookie = createSecureCookie(ACCESS_TOKEN_COOKIE, token, accessTokenMaxAge, "/");
        response.addCookie(cookie);
        addSameSiteAttribute(response, ACCESS_TOKEN_COOKIE, cookieConfig.getSameSite());
        log.debug("Access token cookie set with SameSite={}, maxAge={}s", cookieConfig.getSameSite(), accessTokenMaxAge);
    }

    public void setRefreshTokenCookie(HttpServletResponse response, String token) {
        setRefreshTokenCookie(response, token, false);
    }

    public void setRefreshTokenCookie(HttpServletResponse response, String token, boolean rememberMe) {
        long expirationMs = rememberMe ? jwtConfig.getRefreshToken().getRememberMeExpiration() : jwtConfig.getRefreshToken().getExpiration();
        int refreshTokenMaxAge = (int) (expirationMs / 1000);
        clearCookie(response, REFRESH_TOKEN_COOKIE, LEGACY_REFRESH_TOKEN_COOKIE_PATH);
        Cookie cookie = createSecureCookie(REFRESH_TOKEN_COOKIE, token, refreshTokenMaxAge, REFRESH_TOKEN_COOKIE_PATH);
        response.addCookie(cookie);
        addSameSiteAttribute(response, REFRESH_TOKEN_COOKIE, cookieConfig.getSameSite());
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
        int maxAge = (int) (jwtConfig.getAccessToken().getExpiration() / 1000);
        Cookie cookie = createSecureCookie(ADMIN_ACCESS_TOKEN_COOKIE, token, maxAge, ADMIN_ACCESS_TOKEN_COOKIE_PATH);
        response.addCookie(cookie);
        addSameSiteAttribute(response, ADMIN_ACCESS_TOKEN_COOKIE, cookieConfig.getSameSite());
    }

    public void setAdminRefreshTokenCookie(HttpServletResponse response, String token) {
        int maxAge = (int) (jwtConfig.getRefreshToken().getExpiration() / 1000);
        Cookie cookie = createSecureCookie(ADMIN_REFRESH_TOKEN_COOKIE, token, maxAge, ADMIN_REFRESH_TOKEN_COOKIE_PATH);
        response.addCookie(cookie);
        addSameSiteAttribute(response, ADMIN_REFRESH_TOKEN_COOKIE, cookieConfig.getSameSite());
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

        private Cookie createSecureCookie(String name, String value, int maxAge, String path) {
        Cookie cookie = new Cookie(name, value);
        cookie.setHttpOnly(true);         cookie.setSecure(cookieConfig.isSecure());         cookie.setMaxAge(maxAge);
        cookie.setPath(path);
        

        if (!cookieConfig.getDomain().equals("localhost") && !cookieConfig.getDomain().equals("127.0.0.1")) {
            cookie.setDomain(cookieConfig.getDomain());
            log.debug("Cookie domain set to: {}", cookieConfig.getDomain());
        } else {
            log.debug("Cookie domain not set for localhost/127.0.0.1");
        }

        
        return cookie;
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
                    .collect(java.util.stream.Collectors.joining(", "));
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
        Cookie cookie = new Cookie(cookieName, "");
        cookie.setMaxAge(0);
        cookie.setPath(path);
        cookie.setHttpOnly(true);
        cookie.setSecure(cookieConfig.isSecure());
        
                if (!cookieConfig.getDomain().equals("localhost") && !cookieConfig.getDomain().equals("127.0.0.1")) {
            cookie.setDomain(cookieConfig.getDomain());
        }
        
        response.addCookie(cookie);
        log.debug("Cookie '{}' cleared with path '{}'", cookieName, path);
    }

    public void addSameSiteAttribute(HttpServletResponse response, String cookieName, String sameSite) {
        java.util.Collection<String> cookieHeaders = response.getHeaders("Set-Cookie");
        
        if (cookieHeaders != null && !cookieHeaders.isEmpty()) {
            // Collect all existing Set-Cookie headers
            java.util.List<String> updatedHeaders = new java.util.ArrayList<>();
            
            for (String cookieHeader : cookieHeaders) {
                // Only modify the target cookie, leave others untouched (including XSRF-TOKEN)
                if (cookieHeader.contains(cookieName + "=") && !cookieHeader.contains("SameSite=")) {
                    cookieHeader = cookieHeader + "; SameSite=" + sameSite;
                }
                updatedHeaders.add(cookieHeader);
            }
            
            // Clear and re-add all headers
            response.setHeader("Set-Cookie", null);
            for (String header : updatedHeaders) {
                response.addHeader("Set-Cookie", header);
            }
        }
    }
}
