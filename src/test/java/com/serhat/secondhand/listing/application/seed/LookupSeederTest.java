package com.serhat.secondhand.listing.application.seed;

import com.serhat.secondhand.core.seed.SeedValues;
import com.serhat.secondhand.listing.domain.entity.enums.books.BookGenre;
import com.serhat.secondhand.listing.domain.entity.enums.books.BookType;
import com.serhat.secondhand.listing.domain.entity.enums.realestate.HeatingType;
import jakarta.persistence.EntityManager;
import jakarta.persistence.TypedQuery;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class LookupSeederTest {

    private final EntityManager entityManager = mock(EntityManager.class);
    private final LookupSeeder seeder = new LookupSeeder(entityManager);

    @Test
    void upsert_insertsMissingRowWithDerivedIdAndDetails() {
        tableHolds(BookGenre.class);
        BookType type = new BookType();

        Map<String, BookGenre> seeded = seeder.upsert(BookGenre.class, BookGenre::new,
                List.of(LookupRow.of("book-genre:", "Bilim Kurgu", "Bilim Kurgu", g -> g.setBookType(type))));

        BookGenre genre = seeded.get("BILIM_KURGU");
        assertThat(genre.getId()).isEqualTo(SeedValues.stableId("book-genre:BILIM_KURGU"));
        assertThat(genre.getName()).isEqualTo("BILIM_KURGU");
        assertThat(genre.getBookType()).isSameAs(type);
        verify(entityManager).persist(genre);
        verify(entityManager).flush();
    }

    @Test
    void upsert_reusesRowWithTheSameNameInAnyCase_andRestoresKeyAndLabel() {
        BookType existing = bookType("Roman", "old");
        tableHolds(BookType.class, existing);

        Map<String, BookType> seeded = seeder.upsert(BookType.class, BookType::new,
                List.of(LookupRow.of("book-type:", "ROMAN", "Roman")));

        assertThat(seeded.get("ROMAN")).isSameAs(existing);
        assertThat(existing.getName()).isEqualTo("ROMAN");
        assertThat(existing.getLabel()).isEqualTo("Roman");
        verify(entityManager, never()).persist(any());
    }

    @Test
    void upsert_rejectsDuplicateKeysMissingLabelsAndAnEmptyFile() {
        tableHolds(BookType.class);
        LookupRow<BookType> row = LookupRow.of("book-type:", "ROMAN", "Roman");

        assertThatThrownBy(() -> seeder.upsert(BookType.class, BookType::new, List.of(row, row)))
                .hasMessageContaining("duplicate BookType key: 'ROMAN'");
        assertThatThrownBy(() -> seeder.upsert(BookType.class, BookType::new, List.of(LookupRow.of("book-type:", "ROMAN", " "))))
                .hasMessageContaining("label is missing");
        assertThatThrownBy(() -> seeder.upsert(BookType.class, BookType::new, List.of()))
                .hasMessageContaining("no BookType rows");
    }

    @Test
    void freeNames_thenUpsert_swapsKeysBetweenRowsWithFixedIds() {
        HeatingType a = heating("GAS");
        HeatingType b = heating("STOVE");
        tableHolds(HeatingType.class, a, b);
        List<LookupRow<HeatingType>> rows = List.of(
                new LookupRow<>(a.getId(), "STOVE", "Soba", t -> { }),
                new LookupRow<>(b.getId(), "GAS", "Doğalgaz", t -> { }));

        seeder.freeNames(HeatingType.class, rows);
        assertThat(a.getName()).isEqualTo("LEGACY_" + a.getId());
        assertThat(b.getName()).isEqualTo("LEGACY_" + b.getId());

        seeder.upsert(HeatingType.class, HeatingType::new, rows);
        assertThat(a.getName()).isEqualTo("STOVE");
        assertThat(b.getName()).isEqualTo("GAS");
        verify(entityManager, never()).persist(any());
    }

    @SafeVarargs
    private <T> void tableHolds(Class<T> type, T... rows) {
        TypedQuery<T> query = mock(TypedQuery.class);
        when(query.getResultList()).thenReturn(List.of(rows));
        when(entityManager.createQuery(anyString(), eq(type))).thenReturn(query);
    }

    private static BookType bookType(String name, String label) {
        BookType type = new BookType();
        type.setId(UUID.randomUUID());
        type.setName(name);
        type.setLabel(label);
        return type;
    }

    private static HeatingType heating(String name) {
        HeatingType type = new HeatingType();
        type.setId(UUID.randomUUID());
        type.setName(name);
        return type;
    }
}
