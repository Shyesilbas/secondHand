package com.serhat.secondhand.core.util;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Builds the {@code {value, label}} options that the enum dictionary sends to the frontend. */
public final class EnumOptions {

    private EnumOptions() {
    }

    public static <E extends Enum<E>> List<Map<String, Object>> of(E[] values, Function<E, String> label) {
        return Arrays.stream(values)
                .map(value -> option(value.name(), label.apply(value)))
                .collect(Collectors.toCollection(ArrayList::new));
    }

    public static <E extends Enum<E>> List<String> names(Collection<E> values) {
        return values.stream().map(Enum::name).collect(Collectors.toCollection(ArrayList::new));
    }

    /** Mutable, so a caller can add extra fields to the option. */
    public static Map<String, Object> option(String value, String label) {
        Map<String, Object> option = new LinkedHashMap<>();
        option.put("value", value);
        option.put("label", label);
        return option;
    }

    /** Short marker that changes when any of the prices changes. */
    public static String version(BigDecimal... amounts) {
        return String.valueOf(Arrays.stream(amounts).mapToInt(BigDecimal::hashCode).sum() % 10000);
    }
}
