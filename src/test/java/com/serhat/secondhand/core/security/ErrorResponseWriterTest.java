package com.serhat.secondhand.core.security;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.assertj.core.api.Assertions.assertThat;

class ErrorResponseWriterTest {

    private final MockHttpServletResponse response = new MockHttpServletResponse();

    private JsonNode write(String path, Long retryAfter) throws Exception {
        ErrorResponseWriter.write(new MockHttpServletRequest("GET", path), response, HttpStatus.UNAUTHORIZED,
                "SESSION_EXPIRED", "Session expired", retryAfter);
        return new ObjectMapper().readTree(response.getContentAsString());
    }

    @Test
    void writesTheFieldsTheFrontendReads() throws Exception {
        JsonNode body = write("/api/v1/orders", 12L);

        assertThat(response.getStatus()).isEqualTo(401);
        assertThat(response.getContentType()).startsWith("application/json");
        assertThat(body.get("errorCode").asText()).isEqualTo("SESSION_EXPIRED");
        assertThat(body.get("error").asText()).isEqualTo("Unauthorized");
        assertThat(body.get("message").asText()).isEqualTo("Session expired");
        assertThat(body.get("retryAfter").asLong()).isEqualTo(12);
        assertThat(body.get("timestamp").asText()).isNotBlank();
    }

    @Test
    void aQuoteInThePathCannotBreakOutOfTheJson() throws Exception {
        String path = "/x\",\"admin\":\"true";

        JsonNode body = write(path, null);

        assertThat(body.get("path").asText()).isEqualTo(path);
        assertThat(body.has("admin")).isFalse();
        assertThat(body.has("retryAfter")).isFalse();
    }
}
