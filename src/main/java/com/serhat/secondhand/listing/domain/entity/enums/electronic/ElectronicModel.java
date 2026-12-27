package com.serhat.secondhand.listing.domain.entity.enums.electronic;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Index;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;
import com.serhat.secondhand.core.converter.StringListJsonConverter;
import jakarta.persistence.Convert;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;


@Entity
@Table(name = "electronic_models",
    indexes = {
        @Index(name = "idx_electronic_models_brand_id", columnList = "brand_id"),
        @Index(name = "idx_electronic_models_type_id", columnList = "type_id")
    })
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ElectronicModel {

    @Id
    private UUID id;

    @Column(nullable = false, length = 150)
    private String name;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "brand_id", nullable = false)
    private ElectronicBrand brand;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "type_id")
    private ElectronicType type;

    @Column(name = "release_year")
    private Integer releaseYear;

    @Column(name = "is_legacy")
    private Boolean isLegacy = false;

    @Convert(converter = StringListJsonConverter.class)
    @Column(name = "aliases", columnDefinition = "TEXT")
    private List<String> aliases = new ArrayList<>();

    /** Catalog facts of the model (data/electronics/<type>/<brand>.json "specs"); keys in ElectronicCatalogSpecs. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "specs", nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> specs = new LinkedHashMap<>();

    /** Official colors; each maps to a {@link Color} so color filters keep working. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "colors", nullable = false, columnDefinition = "jsonb")
    private List<ElectronicModelColor> colors = new ArrayList<>();

    /** claude-draft | verified; null when the model has no catalog facts yet. */
    @Column(name = "source", length = 20)
    private String source;
}
