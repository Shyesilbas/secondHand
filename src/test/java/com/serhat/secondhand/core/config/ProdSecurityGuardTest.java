package com.serhat.secondhand.core.config;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

/** Prod startup refuses a Redis without a password. */
class ProdSecurityGuardTest {

    private ProdSecurityGuard guard(MockEnvironment environment) {
        return new ProdSecurityGuard(mock(JwtConfig.class), mock(CookieConfig.class),
                mock(CorsConfigProperties.class), mock(RateLimitConfig.class), environment);
    }

    @Test
    void missingRedisPasswordFailsStartup() {
        assertThatThrownBy(() -> guard(new MockEnvironment()).validate())
                .hasMessageContaining("spring.data.redis.password");
    }

    @Test
    void configuredRedisPasswordIsNotReported() {
        MockEnvironment environment = new MockEnvironment()
                .withProperty("spring.data.redis.password", "s3cret");

        assertThatThrownBy(() -> guard(environment).validate())
                .isInstanceOf(IllegalStateException.class)
                .satisfies(e -> org.assertj.core.api.Assertions.assertThat(e.getMessage()).doesNotContain("redis"));
    }
}
