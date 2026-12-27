package com.serhat.secondhand.listing.application.catalog;

import com.serhat.secondhand.listing.domain.repository.books.BookConditionRepository;
import com.serhat.secondhand.listing.domain.repository.books.BookFormatRepository;
import com.serhat.secondhand.listing.domain.repository.books.BookGenreRepository;
import com.serhat.secondhand.listing.domain.repository.books.BookLanguageRepository;
import com.serhat.secondhand.listing.domain.repository.books.BookTypeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

/** Book lookups. */
@Component
@Order(5)
@RequiredArgsConstructor
class BooksCatalogSection implements CatalogSection {

    private final BookTypeRepository bookTypeRepository;
    private final BookGenreRepository bookGenreRepository;
    private final BookLanguageRepository bookLanguageRepository;
    private final BookFormatRepository bookFormatRepository;
    private final BookConditionRepository bookConditionRepository;

    @Override
    public Map<String, Object> rows() {
        Map<String, Object> rows = new LinkedHashMap<>();
        rows.put("bookTypes", buildBookTypes());
        rows.put("bookGenres", buildBookGenres());
        rows.put("bookLanguages", buildBookLanguages());
        rows.put("bookFormats", buildBookFormats());
        rows.put("bookConditions", buildBookConditions());
        return rows;
    }

    private List<Map<String, Object>> buildBookTypes() {
        return CatalogRows.simple(bookTypeRepository.findAll(),
                t -> t.getId(), t -> t.getName(), t -> t.getLabel());
    }

    private List<Map<String, Object>> buildBookGenres() {
        List<Map<String, Object>> raw = bookGenreRepository.findAll().stream()
                .sorted(Comparator.comparing(t -> Optional.ofNullable(t.getLabel()).orElse(""), String.CASE_INSENSITIVE_ORDER))
                .map(g -> {
                    Map<String, Object> map = new LinkedHashMap<>();
                    map.put("id", g.getId());
                    map.put("name", g.getName());
                    map.put("label", Optional.ofNullable(g.getLabel()).filter(l -> !l.isBlank()).orElse(g.getName()));
                    map.put("bookTypeId", g.getBookType() != null ? g.getBookType().getId() : null);
                    return map;
                })
                .collect(Collectors.toCollection(ArrayList::new));
        return CatalogRows.uniqueBy(raw, item -> {
            String name = CatalogRows.nameKey(item);
            return name.isBlank() ? "" : item.get("bookTypeId") + ":" + name;
        });
    }

    private List<Map<String, Object>> buildBookLanguages() {
        return CatalogRows.simple(bookLanguageRepository.findAll(),
                t -> t.getId(), t -> t.getName(), t -> t.getLabel());
    }

    private List<Map<String, Object>> buildBookFormats() {
        return CatalogRows.simple(bookFormatRepository.findAll(),
                t -> t.getId(), t -> t.getName(), t -> t.getLabel());
    }

    private List<Map<String, Object>> buildBookConditions() {
        return CatalogRows.simple(bookConditionRepository.findAll(),
                t -> t.getId(), t -> t.getName(), t -> t.getLabel());
    }
}
