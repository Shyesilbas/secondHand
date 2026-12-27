package com.serhat.secondhand.core.security;

import com.serhat.secondhand.user.domain.entity.enums.MembershipPlan;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.List;

/**
 * Stateless JWT principal stored in {@link org.springframework.security.core.context.SecurityContextHolder}.
 * Carries only the claims actually verified in the access token so callers never mistake it for a loaded JPA {@code User}.
 */
public record AuthenticatedUser(
        Long id,
        String email,
        List<String> roles,
        MembershipPlan plan
) implements UserDetails {

    public AuthenticatedUser {
        roles = roles == null ? List.of() : List.copyOf(roles);
        plan = plan == null ? MembershipPlan.FREE : plan;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return roles.stream()
                .map(SimpleGrantedAuthority::new)
                .toList();
    }

    @Override
    public String getPassword() {
        return null;
    }

    @Override
    public String getUsername() {
        return email;
    }
}
