package com.serhat.secondhand.core.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;

import java.io.IOException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * JSON error body for requests refused in the filter chain, where {@code GlobalExceptionHandler} does not run.
 * {@code errorCode} is what the frontend branches on; {@code error} is the HTTP reason phrase.
 */
public final class ErrorResponseWriter {

    private static final ObjectMapper MAPPER = new ObjectMapper();

    private ErrorResponseWriter() {
    }

    public static void write(HttpServletRequest request, HttpServletResponse response, HttpStatus status,
                             String errorCode, String message) throws IOException {
        write(request, response, status, errorCode, message, null);
    }

    public static void write(HttpServletRequest request, HttpServletResponse response, HttpStatus status,
                             String errorCode, String message, Long retryAfterSeconds) throws IOException {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("timestamp", Instant.now().toString());
        body.put("status", status.value());
        body.put("error", status.getReasonPhrase());
        body.put("errorCode", errorCode);
        body.put("message", message);
        body.put("path", request.getRequestURI());
        if (retryAfterSeconds != null) {
            body.put("retryAfter", retryAfterSeconds);
        }
        response.setStatus(status.value());
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write(MAPPER.writeValueAsString(body));
    }
}
