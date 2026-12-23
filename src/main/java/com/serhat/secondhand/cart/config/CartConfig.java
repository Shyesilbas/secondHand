package com.serhat.secondhand.cart.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;


@Configuration
@ConfigurationProperties(prefix = "app.cart")
@Getter
@Setter
public class CartConfig {
    private Defaults defaults = new Defaults();

    @Getter
    @Setter
    public static class Defaults {
        private Integer quantity = 1;
    }
}
