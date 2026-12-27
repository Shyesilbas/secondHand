package com.serhat.secondhand.core.jwt;

import org.springframework.http.HttpStatus;
import com.serhat.secondhand.core.security.ErrorResponseWriter;
import com.serhat.secondhand.auth.application.AccessRevocationService;
import com.serhat.secondhand.auth.domain.entity.enums.TokenStatus;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import com.serhat.secondhand.core.security.CookieUtils;
import com.serhat.secondhand.core.security.PublicEndpointRegistry;
import com.serhat.secondhand.user.domain.entity.enums.MembershipPlan;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.MalformedJwtException;
import io.jsonwebtoken.security.SignatureException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Date;
import java.util.List;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.admin.entity.AdminStatus;

@Component
@RequiredArgsConstructor
@Slf4j
public class AuthenticationFilter extends OncePerRequestFilter {

    private final JwtUtils jwtUtils;
    private final CookieUtils cookieUtils;
    private final PublicEndpointRegistry publicEndpointRegistry;
    private final AccessRevocationService accessRevocationService;

    /**
     * Non-controller system paths that are always bypassed by prefix match.
     * These are infrastructure endpoints without a Spring MVC handler method
     * and therefore cannot be annotated with {@code @PublicEndpoint}.
     */
    private static final List<String> SYSTEM_PATH_PREFIXES = List.of(
            "/swagger-ui",
            "/api-docs",
            "/v3/api-docs",
            "/swagger-resources",
            "/webjars",
            "/oauth2/",
            "/login/oauth2/",
            "/ws"
    );

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        // 1. Annotation-driven public controller endpoints (O(1) set lookup after warmup)
        if (publicEndpointRegistry.getPublicEndpoints().contains(path)) {
            return true;
        }
        // 2. Non-controller infrastructure paths — prefix match
        return SYSTEM_PATH_PREFIXES.stream().anyMatch(path::startsWith);
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain) throws ServletException, IOException {

        boolean proceed = true;
        try {
            proceed = authenticate(request, response);
        } catch (ExpiredJwtException e) {
            log.debug("JWT token expired for request to {}: {}", request.getRequestURI(), e.getMessage());
            SecurityContextHolder.clearContext();
        } catch (MalformedJwtException e) {
            log.warn("Malformed JWT token for request to {}: {}", request.getRequestURI(), e.getMessage());
            SecurityContextHolder.clearContext();
        } catch (SignatureException e) {
            log.warn("Invalid JWT signature for request to {}: {}", request.getRequestURI(), e.getMessage());
            SecurityContextHolder.clearContext();
        } catch (JwtException e) {
            log.error("JWT processing error for request to {}: {}", request.getRequestURI(), e.getMessage(), e);
            SecurityContextHolder.clearContext();
        } catch (Exception e) {
            log.error("Unexpected authentication error for request to {}: {}", request.getRequestURI(), e.getMessage(), e);
            SecurityContextHolder.clearContext();
        }

        // Outside the try: an exception from the rest of the chain belongs to it. Caught here, it would be
        // logged as an authentication error and the whole chain would run a second time.
        if (proceed) {
            filterChain.doFilter(request, response);
        }
    }

    /**
     * Reads the token and fills the security context when it is valid for this path.
     *
     * @return false when an error response was already written and the chain must not run
     */
    private boolean authenticate(HttpServletRequest request, HttpServletResponse response) throws IOException {
        String path = request.getRequestURI();
        boolean isAdminPath = path != null && path.startsWith("/api/v1/admin/");
        String jwt = null;
        String subject = null;

        final String authHeader = request.getHeader("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            jwt = authHeader.substring(7);
            log.debug("Token extracted from Authorization header");
        } else if (isAdminPath) {
            jwt = cookieUtils.getAdminAccessTokenFromCookies(request).orElse(null);
        } else {
            jwt = cookieUtils.getAccessTokenFromCookies(request).orElse(null);
        }

        // One signature check and parse per request; every claim below is read from it.
        Claims claims = jwt != null ? jwtUtils.parseClaims(jwt) : null;
        if (claims != null) {
            subject = claims.getSubject();
        }

        if (jwt == null || subject == null) {
            return true;
        }

        if (SecurityContextHolder.getContext().getAuthentication() == null) {
            if (claims.getExpiration() == null || claims.getExpiration().before(new Date())) {
                sendTokenError(response, request, TokenStatus.EXPIRED);
                return false;
            }

            boolean isAdminToken = JwtUtils.isAdminPrincipal(claims);
            if (isAdminPath) {
                if (!isAdminToken) {
                    // Customer JWTs are never accepted on /api/v1/admin/**
                    return true;
                }
                Long adminId = JwtUtils.adminIdFrom(claims);
                if (adminId == null) {
                    sendTokenError(response, request, TokenStatus.EXPIRED);
                    return false;
                }
                if (accessRevocationService.isAdminRevoked(adminId, claims.getIssuedAt(), claims.getId())) {
                    sendTokenError(response, request, TokenStatus.REVOKED);
                    return false;
                }
                AdminAccount adminPrincipal =
                        AdminAccount.builder()
                                .id(adminId)
                                .adminNo(claims.get("adminNo", String.class))
                                .email(subject)
                                .fullName(claims.get("fullName", String.class))
                                .status(AdminStatus.ACTIVE)
                                .build();
                UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                        adminPrincipal,
                        null,
                        List.of(new SimpleGrantedAuthority("ROLE_ADMIN"))
                );
                authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                SecurityContextHolder.getContext().setAuthentication(authToken);
            } else {
                if (isAdminToken) {
                    // Admin JWTs never masquerade as customer Users on marketplace endpoints
                    return true;
                }
                Long userId = JwtUtils.userIdFrom(claims);
                if (userId == null) {
                    sendTokenError(response, request, TokenStatus.EXPIRED);
                    return false;
                }
                // Blocked accounts and revoked sessions: the token is still validly signed, so check Redis.
                if (accessRevocationService.isRevoked(userId, claims.getIssuedAt(), claims.getId())) {
                    sendTokenError(response, request, TokenStatus.REVOKED);
                    return false;
                }
                List<String> roles = JwtUtils.rolesFrom(claims);
                String planStr = claims.get("plan", String.class);
                MembershipPlan plan = planStr != null ? MembershipPlan.valueOf(planStr) : MembershipPlan.FREE;

                AuthenticatedUser principal = new AuthenticatedUser(userId, subject, roles, plan);
                UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                        principal,
                        null,
                        principal.getAuthorities()
                );
                authToken.setDetails(
                        new WebAuthenticationDetailsSource().buildDetails(request)
                );
                SecurityContextHolder.getContext().setAuthentication(authToken);
            }
        }
        return true;
    }

    private void sendTokenError(HttpServletResponse response, HttpServletRequest request, TokenStatus tokenStatus) throws IOException {
        String message;
        String errorCode;
        
        if (tokenStatus == TokenStatus.REVOKED) {
            message = "Session revoked. Log in again";
            errorCode = "SESSION_REVOKED";
        } else if (tokenStatus == TokenStatus.EXPIRED) {
            message = "Session Expired. Login again";
            errorCode = "SESSION_EXPIRED";
        } else {
            message = "Invalid session!.";
            errorCode = "SESSION_INVALID";
        }
        
        ErrorResponseWriter.write(request, response, HttpStatus.UNAUTHORIZED, errorCode, message);
        log.info("Token access blocked - Status: {}, Path: {}", tokenStatus, request.getRequestURI());
    }
}
