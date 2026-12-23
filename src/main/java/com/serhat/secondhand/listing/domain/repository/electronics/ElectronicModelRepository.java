package com.serhat.secondhand.listing.domain.repository.electronics;

import com.serhat.secondhand.listing.domain.entity.enums.electronic.ElectronicModel;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface ElectronicModelRepository extends JpaRepository<ElectronicModel, UUID> {

    /** Models the seed files no longer name and no listing points to; their variants go with them (cascade). */
    @Modifying
    @Query(value = """
            DELETE FROM electronic_models m
            WHERE m.id NOT IN (SELECT unnest(CAST(:keepIds AS uuid[])))
              AND NOT EXISTS (SELECT 1 FROM electronic_listings e WHERE e.electronic_model_id = m.id)
            """, nativeQuery = true)
    int deleteStaleUnreferenced(@Param("keepIds") String keepIds);
}

