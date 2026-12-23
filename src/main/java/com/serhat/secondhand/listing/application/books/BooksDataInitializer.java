package com.serhat.secondhand.listing.application.books;

import com.fasterxml.jackson.databind.JsonNode;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.core.seed.CatalogLegacyPruner;
import com.serhat.secondhand.core.seed.SeedGroup;
import com.serhat.secondhand.core.seed.SeedJsonReader;
import com.serhat.secondhand.core.seed.SeedTask;
import com.serhat.secondhand.listing.application.seed.ConditionCatalog;
import com.serhat.secondhand.listing.application.seed.LookupRow;
import com.serhat.secondhand.listing.application.seed.LookupSeeder;
import com.serhat.secondhand.listing.domain.entity.enums.books.BookCondition;
import com.serhat.secondhand.listing.domain.entity.enums.books.BookFormat;
import com.serhat.secondhand.listing.domain.entity.enums.books.BookGenre;
import com.serhat.secondhand.listing.domain.entity.enums.books.BookLanguage;
import com.serhat.secondhand.listing.domain.entity.enums.books.BookType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Seeds book types, genres, languages, formats and conditions from {@code books.json}, moves listings off retired
 * genres ({@link BookGenreRemapper}) and then seeds the edition catalog ({@link BookCatalogSeeder}).
 * A genre is keyed {@code TYPE_GENRE}, because the same genre key repeats under several types.
 */
@Component
@RequiredArgsConstructor
public class BooksDataInitializer implements SeedTask {

    private static final String PATH = "data/books/books.json";

    private final SeedJsonReader json;
    private final LookupSeeder lookupSeeder;
    private final CatalogLegacyPruner legacyPruner;
    private final ConditionCatalog conditionCatalog;
    private final BookCatalogSeeder catalogSeeder;
    private final BookGenreRemapper genreRemapper;

    @Override
    public String key() {
        return "books";
    }

    @Override
    public SeedGroup group() {
        return SeedGroup.LISTING_CATALOG;
    }

    @Override
    public Result<Void> run() {
        JsonNode root = json.tree(PATH);
        Map<String, BookType> types = lookupSeeder.upsert(BookType.class, BookType::new,
                LookupRow.listOf("book-type:", root.path("types")));
        List<BookGenreRemapper.Replacement> replacements = new ArrayList<>();
        Map<String, BookGenre> genres = lookupSeeder.upsert(BookGenre.class, BookGenre::new,
                genreRows(root.path("genres"), types, replacements));
        Map<String, BookLanguage> languages = lookupSeeder.upsert(BookLanguage.class, BookLanguage::new,
                LookupRow.listOf("book-language:", root.path("languages")));
        Map<String, BookFormat> formats = lookupSeeder.upsert(BookFormat.class, BookFormat::new,
                LookupRow.listOf("book-format:", root.path("formats")));
        Map<String, BookCondition> conditions = lookupSeeder.upsert(BookCondition.class, BookCondition::new,
                conditionCatalog.rows("book-condition:", root.path("conditions"), PATH));

        genreRemapper.remap(replacements, genres.keySet(), types.keySet());
        // genres reference types, so they go first
        legacyPruner.prune("book_genres", genres.keySet());
        legacyPruner.prune("book_types", types.keySet());
        legacyPruner.prune("book_languages", languages.keySet());
        legacyPruner.prune("book_formats", formats.keySet());
        legacyPruner.prune("book_conditions", conditions.keySet());
        catalogSeeder.seed(types, genres, languages, formats);
        return Result.success();
    }

    private static List<LookupRow<BookGenre>> genreRows(JsonNode genresByType, Map<String, BookType> types,
                                                        List<BookGenreRemapper.Replacement> replacements) {
        List<LookupRow<BookGenre>> rows = new ArrayList<>();
        genresByType.properties().forEach(entry -> {
            BookType type = types.get(entry.getKey());
            if (type == null) {
                throw new IllegalStateException(PATH + ": genres list the unknown type " + entry.getKey());
            }
            for (JsonNode node : entry.getValue()) {
                LookupRow<BookGenre> row = LookupRow.of("book-genre:", entry.getKey() + "_" + node.path("key").asText(),
                        node.path("label").asText(), genre -> genre.setBookType(type));
                rows.add(row);
                collectReplacements(node.path("replaces"), row.key(), replacements);
            }
        });
        return rows;
    }

    /** {@code replaces}: old full genre keys, or {@code {"from": key, "attributes": {...}}} to also set listing attributes. */
    private static void collectReplacements(JsonNode replaces, String genreKey, List<BookGenreRemapper.Replacement> replacements) {
        for (JsonNode node : replaces) {
            String from = (node.isObject() ? node.path("from") : node).asText();
            if (from.isBlank()) {
                throw new IllegalStateException(PATH + ": " + genreKey + " has an empty 'replaces' entry");
            }
            replacements.add(new BookGenreRemapper.Replacement(from, genreKey, node.path("attributes")));
        }
    }
}
