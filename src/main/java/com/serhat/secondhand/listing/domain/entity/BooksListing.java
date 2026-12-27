package com.serhat.secondhand.listing.domain.entity;

import com.serhat.secondhand.listing.domain.entity.enums.books.BookCondition;
import com.serhat.secondhand.listing.domain.entity.enums.books.BookEdition;
import com.serhat.secondhand.listing.domain.entity.enums.books.BookFormat;
import com.serhat.secondhand.listing.domain.entity.enums.books.BookGenre;
import com.serhat.secondhand.listing.domain.entity.enums.books.BookLanguage;
import com.serhat.secondhand.listing.domain.entity.enums.books.BookType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Index;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;
import org.hibernate.annotations.BatchSize;

@Entity
@Table(name = "books_listings",
    indexes = {
        @Index(name = "idx_books_listings_book_genre_id", columnList = "book_genre_id"),
        @Index(name = "idx_books_listings_edition", columnList = "edition_id")
    })
@Getter @Setter
@NoArgsConstructor
@SuperBuilder
@BatchSize(size = 20)
public class BooksListing extends Listing {

    private String author;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "book_type_id")
    private BookType bookType;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "book_genre_id")
    private BookGenre genre;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "book_language_id")
    private BookLanguage language;

    private Integer publicationYear;

    private Integer pageCount;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "book_format_id")
    private BookFormat format;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "book_condition_id")
    private BookCondition condition;

    /** ISBN-13 (an ISBN-10 is converted on save). */
    @Column(length = 20)
    private String isbn;

    /** Catalog edition; when set, the book facts above are copied from it (see BooksEditionSnapshotter). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "edition_id")
    private BookEdition edition;

    @Column(length = 200)
    private String publisher;

    @Column(length = 200)
    private String translator;

    /** Attribute scope = book type name (e.g. SINAV_HAZIRLIK). */
    @Override
    public String attributeScopeKey() {
        return bookType != null ? bookType.getName() : null;
    }
}


