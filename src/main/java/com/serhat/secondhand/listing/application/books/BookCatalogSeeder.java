package com.serhat.secondhand.listing.application.books;

import com.serhat.secondhand.core.seed.CatalogLegacyPruner;
import com.serhat.secondhand.core.seed.SeedJsonReader;
import com.serhat.secondhand.core.seed.SeedValues;
import com.serhat.secondhand.listing.application.seed.LookupRow;
import com.serhat.secondhand.listing.application.seed.LookupSeeder;
import com.serhat.secondhand.listing.domain.entity.enums.books.BookAuthor;
import com.serhat.secondhand.listing.domain.entity.enums.books.BookEdition;
import com.serhat.secondhand.listing.domain.entity.enums.books.BookFormat;
import com.serhat.secondhand.listing.domain.entity.enums.books.BookGenre;
import com.serhat.secondhand.listing.domain.entity.enums.books.BookLanguage;
import com.serhat.secondhand.listing.domain.entity.enums.books.BookPublisher;
import com.serhat.secondhand.listing.domain.entity.enums.books.BookType;
import com.serhat.secondhand.listing.domain.entity.enums.books.BookWork;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Seeds the book catalog (authors, publishers, works, editions) from {@code data/books/catalog.json}; runs as part
 * of the {@code books} seed after types, genres, languages and formats. Unknown keys, an invalid ISBN or a missing
 * {@code source} fail the seed. Editions and works that left the file are deleted unless a listing points at the
 * edition; authors and publishers through {@link CatalogLegacyPruner}.
 */
@Slf4j
@Component
@RequiredArgsConstructor
class BookCatalogSeeder {

    private static final String PATH = "data/books/catalog.json";

    record Catalog(List<Entry> publishers, List<Entry> authors, List<Work> works) {
    }

    record Entry(String key, String label) {
    }

    record Work(String key, String title, String type, String genre, List<String> authors, String originalLanguage,
                String source, List<Edition> editions) {
    }

    record Edition(String isbn, String publisher, Integer year, Integer pages, String format, String language,
                   String translator, String cover, Integer examYear, String source) {
    }

    private final SeedJsonReader json;
    private final EntityManager entityManager;
    private final JdbcTemplate jdbcTemplate;
    private final LookupSeeder lookupSeeder;
    private final CatalogLegacyPruner legacyPruner;

    void seed(Map<String, BookType> types, Map<String, BookGenre> genres, Map<String, BookLanguage> languages,
              Map<String, BookFormat> formats) {
        Catalog catalog = load();
        Map<String, BookAuthor> authors = lookupSeeder.upsert(BookAuthor.class, BookAuthor::new,
                entries("book-author:", catalog.authors()));
        Map<String, BookPublisher> publishers = lookupSeeder.upsert(BookPublisher.class, BookPublisher::new,
                entries("book-publisher:", catalog.publishers()));
        Map<UUID, BookWork> existingWorks = new HashMap<>();
        entityManager.createQuery("SELECT DISTINCT w FROM BookWork w LEFT JOIN FETCH w.authors", BookWork.class)
                .getResultList().forEach(w -> existingWorks.put(w.getId(), w));
        Map<UUID, BookEdition> existingEditions = new HashMap<>();
        entityManager.createQuery("SELECT e FROM BookEdition e", BookEdition.class)
                .getResultList().forEach(e -> existingEditions.put(e.getId(), e));

        Set<UUID> keptWorks = new HashSet<>();
        Set<UUID> keptEditions = new HashSet<>();
        Set<String> isbns = new HashSet<>();
        int editionCount = 0;
        for (Work w : catalog.works()) {
            String where = "work " + w.key();
            UUID workId = SeedValues.stableId("book-work:" + w.key());
            if (!keptWorks.add(workId)) {
                throw new IllegalStateException(PATH + ": duplicate work key " + w.key());
            }
            BookWork work = existingWorks.get(workId);
            boolean newWork = work == null;
            if (newWork) {
                work = new BookWork();
                work.setId(workId);
            }
            work.setName(w.key());
            work.setTitle(SeedValues.requireText(w.title(), "title", PATH + ": " + where));
            work.setBookType(lookup(types, w.type(), where + " type"));
            work.setGenre(lookup(genres, w.type() + "_" + w.genre(), where + " genre"));
            work.setOriginalLanguage(w.originalLanguage() == null ? null : lookup(languages, w.originalLanguage(), where + " originalLanguage"));
            work.setSource(SeedValues.requireSource(w.source(), PATH + ": " + where));
            List<BookAuthor> workAuthors = new ArrayList<>();
            for (String a : w.authors() == null ? List.<String>of() : w.authors()) {
                workAuthors.add(lookup(authors, a, where + " author"));
            }
            if (workAuthors.isEmpty()) {
                throw new IllegalStateException(PATH + ": " + where + " has no authors");
            }
            if (!work.getAuthors().equals(workAuthors)) {
                work.getAuthors().clear();
                work.getAuthors().addAll(workAuthors);
            }
            if (newWork) {
                entityManager.persist(work);
            }

            if (w.editions() == null || w.editions().isEmpty()) {
                throw new IllegalStateException(PATH + ": " + where + " has no editions");
            }
            for (Edition e : w.editions()) {
                String isbn = null;
                if (e.isbn() != null) {
                    isbn = Isbn.toIsbn13(e.isbn()).filter(e.isbn()::equals).orElseThrow(() ->
                            new IllegalStateException(PATH + ": " + where + " has an invalid ISBN-13 " + e.isbn()));
                    if (!isbns.add(isbn)) {
                        throw new IllegalStateException(PATH + ": duplicate ISBN " + isbn);
                    }
                }
                UUID editionId = SeedValues.stableId("book-edition:" + (isbn != null ? isbn : w.key() + ":" + e.publisher() + ":" + e.year()));
                if (!keptEditions.add(editionId)) {
                    throw new IllegalStateException(PATH + ": " + where + " lists the same edition twice (" + e.publisher() + " " + e.year() + ")");
                }
                BookEdition edition = existingEditions.get(editionId);
                boolean newEdition = edition == null;
                if (newEdition) {
                    edition = new BookEdition();
                    edition.setId(editionId);
                }
                edition.setWork(work);
                edition.setIsbn(isbn);
                edition.setPublisher(lookup(publishers, e.publisher(), where + " publisher"));
                edition.setPublicationYear(e.year());
                edition.setPageCount(e.pages());
                edition.setFormat(lookup(formats, e.format(), where + " format"));
                edition.setLanguage(lookup(languages, e.language(), where + " language"));
                edition.setTranslator(e.translator());
                edition.setCoverUrl(e.cover());
                edition.setExamYear(e.examYear());
                edition.setSource(SeedValues.requireSource(e.source(), PATH + ": " + where + " edition"));
                if (e.pages() != null && e.pages() <= 0 || e.year() != null && (e.year() < 1450 || e.year() > 2100)) {
                    throw new IllegalStateException(PATH + ": " + where + " has an invalid year or page count");
                }
                if (newEdition) {
                    entityManager.persist(edition);
                }
                editionCount++;
            }
        }
        entityManager.flush();
        pruneEditionsAndWorks(keptEditions, keptWorks);
        legacyPruner.prune("book_authors", authors.keySet());
        legacyPruner.prune("book_publishers", publishers.keySet());
        int synced = syncLinkedListingTypes();
        log.info("Book catalog: {} works, {} editions, {} authors, {} publishers; {} linked listing(s) moved to their work's type/genre",
                catalog.works().size(), editionCount, authors.size(), publishers.size(), synced);
    }

    /** Listings linked to an edition follow their work when the catalog moves it to another type or genre. */
    private int syncLinkedListingTypes() {
        return jdbcTemplate.update("""
                UPDATE books_listings b SET book_type_id = w.book_type_id, book_genre_id = w.book_genre_id
                FROM book_editions e JOIN book_works w ON w.id = e.work_id
                WHERE b.edition_id = e.id
                  AND (b.book_type_id <> w.book_type_id OR b.book_genre_id <> w.book_genre_id)
                """);
    }

    private Catalog load() {
        Catalog catalog = json.read(PATH, Catalog.class);
        if (catalog.works() == null || catalog.works().isEmpty() || catalog.authors() == null || catalog.publishers() == null) {
            throw new IllegalStateException(PATH + " needs publishers, authors and works");
        }
        return catalog;
    }

    private static <T> List<LookupRow<T>> entries(String prefix, List<Entry> entries) {
        return entries.stream().map(e -> LookupRow.<T>of(prefix, e.key(), e.label())).toList();
    }

    /** A stale edition stays while a listing points at it, and a stale work stays while it has an edition. */
    private void pruneEditionsAndWorks(Set<UUID> keptEditions, Set<UUID> keptWorks) {
        int editions = jdbcTemplate.update("""
                DELETE FROM book_editions e WHERE e.id NOT IN (SELECT unnest(CAST(? AS uuid[])))
                  AND NOT EXISTS (SELECT 1 FROM books_listings b WHERE b.edition_id = e.id)
                """, SeedValues.uuidArray(keptEditions));
        int works = jdbcTemplate.update("""
                DELETE FROM book_works w WHERE w.id NOT IN (SELECT unnest(CAST(? AS uuid[])))
                  AND NOT EXISTS (SELECT 1 FROM book_editions e WHERE e.work_id = w.id)
                """, SeedValues.uuidArray(keptWorks));
        Integer inUse = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM book_editions WHERE id NOT IN (SELECT unnest(CAST(? AS uuid[])))", Integer.class,
                SeedValues.uuidArray(keptEditions));
        if (inUse != null && inUse > 0) {
            log.warn("Kept {} book edition(s) that left the catalog because listings point at them", inUse);
        }
        if (editions + works > 0) {
            log.info("Pruned {} book edition(s) and {} work(s) that left the catalog", editions, works);
        }
    }

    private static <T> T lookup(Map<String, T> rows, String key, String where) {
        T row = key == null ? null : rows.get(key);
        if (row == null) {
            throw new IllegalStateException(PATH + ": " + where + " '" + key + "' is not in the catalog");
        }
        return row;
    }
}
