package com.serhat.secondhand.listing.domain.entity.enums.common;

import java.util.UUID;

/** A key/label catalog table that a seed file owns; written only by {@code LookupSeeder}. */
public interface SeedableLookup extends Labelable {
    void setId(UUID id);
    void setName(String name);
    void setLabel(String label);
}
