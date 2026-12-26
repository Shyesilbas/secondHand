package com.serhat.secondhand.core.security;

import com.serhat.secondhand.forum.api.ForumController;
import com.serhat.secondhand.forum.application.ForumService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.context.support.StaticWebApplicationContext;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import org.springframework.stereotype.Controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

class PublicEndpointRegistryTest {

    private static final String THREADS = "/api/v1/forums/threads";

    private PublicEndpointRegistry registry;
    private PublicRouteRequestMatcher matcher;

    @BeforeEach
    void setUp() {
        StaticWebApplicationContext context = new StaticWebApplicationContext();
        context.registerBean(ForumController.class, () -> new ForumController(mock(ForumService.class)));
        context.registerBean(OnlyPublicController.class, OnlyPublicController::new);
        context.refresh();
        RequestMappingHandlerMapping mapping = new RequestMappingHandlerMapping();
        mapping.setApplicationContext(context);
        mapping.afterPropertiesSet();
        registry = new PublicEndpointRegistry(mapping);
        matcher = new PublicRouteRequestMatcher(registry.getRoutes());
    }

    @Test
    void literalPathSharedWithProtectedHandlerKeepsTokenParsing() {
        // GET is public, POST needs a signed-in user: skipping the token would answer 401 to everyone.
        assertThat(registry.getPublicEndpoints()).containsExactly("/only-public");
    }

    @Test
    void guestsMayOnlyReadTheForum() {
        assertThat(isPublic("GET", THREADS)).isTrue();
        assertThat(isPublic("GET", THREADS + "/1")).isTrue();
        assertThat(isPublic("GET", THREADS + "/1/comments")).isTrue();

        assertThat(isPublic("POST", THREADS)).isFalse();
        assertThat(isPublic("PATCH", THREADS + "/1")).isFalse();
        assertThat(isPublic("PATCH", THREADS + "/1/status")).isFalse();
        assertThat(isPublic("DELETE", THREADS + "/1")).isFalse();
        assertThat(isPublic("POST", THREADS + "/1/reaction")).isFalse();
        assertThat(isPublic("POST", THREADS + "/1/comments")).isFalse();
        assertThat(isPublic("POST", THREADS + "/1/comments/2/reaction")).isFalse();
    }

    private boolean isPublic(String method, String path) {
        return matcher.matches(new MockHttpServletRequest(method, path));
    }

    @Controller
    static class OnlyPublicController {
        @PublicEndpoint
        @GetMapping("/only-public")
        public void read() {
        }
    }
}
