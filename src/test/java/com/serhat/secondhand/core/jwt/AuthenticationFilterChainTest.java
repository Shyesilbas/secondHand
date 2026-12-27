package com.serhat.secondhand.core.jwt;

import com.serhat.secondhand.auth.application.AccessRevocationService;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import com.serhat.secondhand.core.security.CookieUtils;
import com.serhat.secondhand.core.security.PublicEndpointRegistry;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.entity.enums.MembershipPlan;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Date;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** An error behind the filter must leave it as it is: the request must never be processed a second time. */
class AuthenticationFilterChainTest {

    private final JwtUtils jwtUtils = mock(JwtUtils.class);
    private final CookieUtils cookieUtils = mock(CookieUtils.class);
    private final PublicEndpointRegistry registry = mock(PublicEndpointRegistry.class);
    private final AccessRevocationService revocation = mock(AccessRevocationService.class);
    private final AuthenticationFilter filter = new AuthenticationFilter(jwtUtils, cookieUtils, registry, revocation);
    private final AtomicInteger runs = new AtomicInteger();
    private final FilterChain failingChain = (request, response) -> {
        runs.incrementAndGet();
        throw new IllegalStateException("handler failed");
    };

    @BeforeEach
    void setUp() {
        when(registry.getPublicEndpoints()).thenReturn(Set.of());
        when(cookieUtils.getAccessTokenFromCookies(any())).thenReturn(Optional.empty());
    }

    @AfterEach
    void clear() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void guestRequestRunsOnceWhenTheHandlerFails() {
        assertRunsOnce(new MockHttpServletRequest("POST", "/api/v1/listings/filter"));
    }

    @Test
    void customerTokenOnAdminPathRunsOnceWhenTheHandlerFails() {
        assertRunsOnce(requestWithToken("/api/v1/admin/tasks"));
    }

    @Test
    void revokedTokenStopsTheChain() throws Exception {
        MockHttpServletRequest request = requestWithToken("/api/v1/orders");
        when(revocation.isRevoked(anyLong(), any(), any())).thenReturn(true);
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(request, response, failingChain);

        assertThat(runs).hasValue(0);
        assertThat(response.getStatus()).isEqualTo(401);
        assertThat(response.getContentAsString()).contains("SESSION_REVOKED");
    }

    @Test
    void unreadableTokenContinuesAsGuest() {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/orders");
        request.addHeader("Authorization", "Bearer broken");
        when(jwtUtils.parseClaims("broken")).thenThrow(new io.jsonwebtoken.MalformedJwtException("broken"));

        assertRunsOnce(request);
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    @Test
    void validCustomerTokenSetsAuthenticatedUserPrincipalNotJpaUser() throws Exception {
        Claims claims = io.jsonwebtoken.Jwts.claims()
                .subject("alice@example.com")
                .expiration(new Date(System.currentTimeMillis() + 60_000))
                .issuedAt(new Date())
                .add("userId", 42L)
                .add("roles", List.of("ROLE_USER"))
                .add("plan", "PREMIUM")
                .build();
        when(jwtUtils.parseClaims("valid-token")).thenReturn(claims);
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/orders");
        request.addHeader("Authorization", "Bearer valid-token");

        filter.doFilter(request, new MockHttpServletResponse(), (req, res) -> runs.incrementAndGet());

        assertThat(runs).hasValue(1);
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        assertThat(auth).isNotNull();
        assertThat(auth.getPrincipal()).isInstanceOf(AuthenticatedUser.class);
        assertThat(auth.getPrincipal()).isNotInstanceOf(User.class);

        AuthenticatedUser principal = (AuthenticatedUser) auth.getPrincipal();
        assertThat(principal.id()).isEqualTo(42L);
        assertThat(principal.email()).isEqualTo("alice@example.com");
        assertThat(principal.roles()).containsExactly("ROLE_USER");
        assertThat(principal.plan()).isEqualTo(MembershipPlan.PREMIUM);
        assertThat(auth.getName()).isEqualTo("alice@example.com");
        assertThat(auth.getAuthorities())
                .extracting(GrantedAuthority::getAuthority)
                .containsExactly("ROLE_USER");
    }

    @Test
    void missingPlanClaimDefaultsToFree() throws Exception {
        MockHttpServletRequest request = requestWithToken("/api/v1/orders");

        filter.doFilter(request, new MockHttpServletResponse(), (req, res) -> runs.incrementAndGet());

        AuthenticatedUser principal = (AuthenticatedUser) SecurityContextHolder.getContext()
                .getAuthentication().getPrincipal();
        assertThat(principal.id()).isEqualTo(7L);
        assertThat(principal.plan()).isEqualTo(MembershipPlan.FREE);
    }

    private MockHttpServletRequest requestWithToken(String path) {
        Claims claims = io.jsonwebtoken.Jwts.claims()
                .subject("a@b.com")
                .expiration(new Date(System.currentTimeMillis() + 60_000))
                .issuedAt(new Date())
                .add("userId", 7L)
                .build();
        when(jwtUtils.parseClaims("token")).thenReturn(claims);
        MockHttpServletRequest request = new MockHttpServletRequest("GET", path);
        request.addHeader("Authorization", "Bearer token");
        return request;
    }

    private void assertRunsOnce(MockHttpServletRequest request) {
        assertThatThrownBy(() -> filter.doFilter(request, new MockHttpServletResponse(), failingChain))
                .isInstanceOf(IllegalStateException.class).hasMessage("handler failed");
        assertThat(runs).hasValue(1);
    }
}
