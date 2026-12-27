package com.serhat.secondhand.core.security;

import org.springframework.http.HttpStatus;
import com.serhat.secondhand.core.config.RateLimitConfig;
import com.serhat.secondhand.core.redis.RedisKeys;
import jakarta.annotation.PostConstruct;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.lang.NonNull;
import org.springframework.scripting.support.ResourceScriptSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/**
 * Per-IP, per-category request limit. Counters live in Redis (fixed window), so
 * every instance shares them.
 * If Redis cannot be reached the request is rejected with 503 instead of
 * passing unlimited.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
@Slf4j
@RequiredArgsConstructor
public class RateLimitingFilter extends OncePerRequestFilter {

    private final RateLimitConfig rateLimitConfig;
    private final ClientIpResolver clientIpResolver;
    private final StringRedisTemplate redisTemplate;

    private DefaultRedisScript<Long> windowScript;

    @PostConstruct
    public void init() {
        windowScript = new DefaultRedisScript<>();
        windowScript.setScriptSource(new ResourceScriptSource(new ClassPathResource("scripts/rate_limit_window.lua")));
        windowScript.setResultType(Long.class);

        log.info(
                "RateLimitingFilter initialized - Enabled: {}, Auth: {}/{}s, Payment: {}/{}s, AI: {}/{}s, General: {}/{}s",
                rateLimitConfig.isEnabled(),
                Category.AUTH.resolveLimit(rateLimitConfig), rateLimitConfig.getWindowSizeSeconds(),
                Category.PAYMENT.resolveLimit(rateLimitConfig), rateLimitConfig.getWindowSizeSeconds(),
                Category.AI.resolveLimit(rateLimitConfig), rateLimitConfig.getWindowSizeSeconds(),
                Category.GENERAL.resolveLimit(rateLimitConfig), rateLimitConfig.getWindowSizeSeconds());
    }

    @Override
    protected boolean shouldNotFilter(@NonNull HttpServletRequest request) {
        if (!rateLimitConfig.isEnabled()) {
            return true;
        }

        String method = request.getMethod();
        if ("OPTIONS".equalsIgnoreCase(method)) {
            return true;
        }

        String uri = request.getRequestURI();
        return uri.startsWith("/swagger-ui") ||
                uri.startsWith("/api-docs") ||
                uri.startsWith("/v3/api-docs") ||
                uri.startsWith("/ws/") ||
                uri.startsWith("/actuator/");
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain) throws ServletException, IOException {

        String clientIp = clientIpResolver.resolve(request);
        String requestURI = request.getRequestURI();
        Category category = categorize(request.getMethod(), requestURI);

        int windowSeconds = rateLimitConfig.getWindowSizeSeconds();
        int maxRequestsPerWindow = category.resolveLimit(rateLimitConfig);

        long windowMillis = windowSeconds * 1000L;
        long now = System.currentTimeMillis();
        long windowIndex = now / windowMillis;
        long resetAt = (windowIndex + 1) * windowMillis;
        String key = RedisKeys.requestRateLimit(category.name, clientIp, windowIndex);

        long count;
        try {
            Long result = redisTemplate.execute(windowScript, List.of(key), String.valueOf(windowMillis));
            if (result == null) {
                throw new IllegalStateException("Rate limit script returned no count");
            }
            count = result;
        } catch (DataAccessException | IllegalStateException e) {
            log.error("Rate limiter unavailable, rejecting request - URI: {}, error: {}", requestURI, e.getMessage());
            ErrorResponseWriter.write(request, response, HttpStatus.SERVICE_UNAVAILABLE, "RATE_LIMITER_UNAVAILABLE",
                    "Rate limiter is unavailable. Please retry shortly.");
            return;
        }

        if (count > maxRequestsPerWindow) {
            long retryAfterSeconds = Math.max(1, (resetAt - now + 999) / 1000);
            response.setHeader("X-RateLimit-Limit", String.valueOf(maxRequestsPerWindow));
            response.setHeader("X-RateLimit-Remaining", "0");
            response.setHeader("X-RateLimit-Reset", String.valueOf(resetAt));
            response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));
            ErrorResponseWriter.write(request, response, HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMIT_EXCEEDED",
                    String.format(
                            "Rate limit exceeded. Maximum %d requests per %d seconds allowed for this endpoint type.",
                            maxRequestsPerWindow, windowSeconds),
                    retryAfterSeconds);
            log.warn("Rate limit exceeded - IP: {}, URI: {}, Limit: {}/{}s", clientIp, requestURI, maxRequestsPerWindow,
                    windowSeconds);
            return;
        }

        response.setHeader("X-RateLimit-Limit", String.valueOf(maxRequestsPerWindow));
        response.setHeader("X-RateLimit-Remaining", String.valueOf(Math.max(0, maxRequestsPerWindow - count)));
        response.setHeader("X-RateLimit-Reset", String.valueOf(resetAt));
        filterChain.doFilter(request, response);
    }

    /**
     * Writes that move money or reserve stock outside {@code /payments}. Reads under these prefixes (public
     * showcase browsing, wallet balance) stay in the general bucket.
     */
    static final List<String> MONEY_WRITE_PREFIXES = List.of(
            "/api/v1/orders/checkout",
            "/api/checkout",
            "/api/v1/e-wallets/deposit",
            "/api/v1/e-wallets/withdraw",
            "/api/v1/memberships/upgrade",
            "/api/v1/showcases",
            "/api/v1/listings/pay-fee");

    static Category categorize(String method, String uri) {
        if (uri.startsWith("/api/auth/") || uri.startsWith("/api/v1/auth/")) {
            return Category.AUTH;
        }
        if (uri.startsWith("/api/ai/") || uri.startsWith("/api/v1/ai/")) {
            return Category.AI;
        }
        if (isUnder(uri, "/api/payment") || isUnder(uri, "/api/v1/payments")) {
            return Category.PAYMENT;
        }
        boolean write = method != null && !"GET".equalsIgnoreCase(method) && !"HEAD".equalsIgnoreCase(method)
                && !"OPTIONS".equalsIgnoreCase(method);
        if (write && MONEY_WRITE_PREFIXES.stream().anyMatch(prefix -> isUnder(uri, prefix))) {
            return Category.PAYMENT;
        }
        return Category.GENERAL;
    }

    private static boolean isUnder(String uri, String prefix) {
        return uri.equals(prefix) || uri.startsWith(prefix + "/");
    }

    enum Category {
        AUTH("auth"), AI("ai"), PAYMENT("payment"), GENERAL("general");

        final String name;

        Category(String name) {
            this.name = name;
        }

        int resolveLimit(RateLimitConfig config) {
            int window = config.getWindowSizeSeconds();
            return switch (this) {
                case AUTH -> config.getAuth().resolveLimit(window, 20);
                case AI -> config.getAi().resolveLimit(window, 15);
                case PAYMENT -> config.getPayment().resolveLimit(window, 10);
                case GENERAL -> config.getGeneral().resolveLimit(window, 150);
            };
        }

        int requestsPerSecond(RateLimitConfig config) {
            return resolveLimit(config);
        }
    }
}
