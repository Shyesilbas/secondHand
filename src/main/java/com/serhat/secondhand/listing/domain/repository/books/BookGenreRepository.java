package com.serhat.secondhand.listing.domain.repository.books;

import com.serhat.secondhand.listing.domain.entity.enums.books.BookGenre;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface BookGenreRepository extends JpaRepository<BookGenre, UUID> {

    // Not cached: these are JPA entities (lazy proxies, mutable seed rows). CatalogBundleService caches the output.
    List<BookGenre> findAll();
}

