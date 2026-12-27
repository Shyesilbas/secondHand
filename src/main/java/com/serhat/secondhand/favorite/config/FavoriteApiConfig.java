package com.serhat.secondhand.favorite.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConfigurationProperties(prefix = "app.favorite")
@Getter
@Setter
public class FavoriteApiConfig {

    private int userFavoritesDefaultSize = 20;

    public int resolveUserFavoritesSize(Integer requestedSize) {
        return normalizePositive(requestedSize, userFavoritesDefaultSize);
    }

    private int normalizePositive(Integer requested, int fallback) {
        if (requested == null || requested < 1) {
            return fallback;
        }
        return requested;
    }
}
