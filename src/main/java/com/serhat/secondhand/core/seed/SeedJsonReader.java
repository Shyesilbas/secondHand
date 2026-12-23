package com.serhat.secondhand.core.seed;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;

/**
 * Reads seed JSON from the classpath. Unknown properties are rejected, so a typo in a seed file fails the seed
 * instead of being ignored; every failure names the file.
 */
@Component
public class SeedJsonReader {

    private final ObjectMapper strictMapper;

    public SeedJsonReader(ObjectMapper objectMapper) {
        this.strictMapper = objectMapper.copy().enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
    }

    public JsonNode tree(String path) {
        return read(new ClassPathResource(path), strictMapper::readTree);
    }

    public <T> T read(String path, TypeReference<T> type) {
        return read(new ClassPathResource(path), is -> strictMapper.readValue(is, type));
    }

    public <T> T read(String path, Class<T> type) {
        return read(new ClassPathResource(path), type);
    }

    public <T> T read(Resource resource, Class<T> type) {
        return read(resource, is -> strictMapper.readValue(is, type));
    }

    private static <T> T read(Resource resource, JsonParser<T> parser) {
        try (InputStream is = resource.getInputStream()) {
            T value = parser.parse(is);
            if (value == null) {
                throw new IllegalStateException("Seed file is empty: " + resource.getDescription());
            }
            return value;
        } catch (IOException e) {
            throw new IllegalStateException("Cannot read seed file " + resource.getDescription() + ": " + e.getMessage(), e);
        }
    }

    @FunctionalInterface
    private interface JsonParser<T> {
        T parse(InputStream is) throws IOException;
    }
}
