package com.serhat.secondhand.core.seed;

import com.serhat.secondhand.core.result.Result;

/** One seed that {@link CatalogSeedStartupRunner} runs, inside a transaction it opens. */
public interface SeedTask {
    /** Lower-case name used in {@code --app.seed}; unique across all tasks. */
    String key();

    SeedGroup group();

    /** An error result or an exception rolls the whole seed back and stops startup. */
    Result<Void> run();
}
