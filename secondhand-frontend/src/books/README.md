# Book Catalog UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`listing`](../../../src/main/java/com/serhat/secondhand/listing/README.md)
> - **Architecture Deep Dive:** [`docs/catalog-and-category-polymorphism.md`](../../../docs/catalog-and-category-polymorphism.md)

## 1. Scope
Books, exam preparation, textbooks, comics and periodicals. Types, genres, languages and formats come from `useEnums` (source: `data/books/books.json`).

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.catalog.bookLookup(isbn ? 'isbn' : 'search', isbn ? compactIsbn(q) : q.toLocaleLowerCase('tr'))` | `bookCatalogQuery.js` |

## 3. Editions and ISBN (`BookEditionPicker`)

- The seller searches by title, author or ISBN. `bookCatalogQuery.js` decides whether the text is an ISBN and strips hyphens; the backend accepts ISBN-10 and ISBN-13 and converts to 13 digits.
- Picking an edition sets `editionId` and fills author, publisher, year, page count, language and format; these fields are read-only while the edition is linked, because `BooksEditionSnapshotter` writes them again on save.
- Without an edition the seller types the facts by hand.

## 4. Attributes

Extra fields per book type (exam subject, solved ratio, grade level, age range, volume, issue number, usage marks) are defined in `src/main/resources/data/attributes/books.json` and rendered by the shared attribute section of [`listing`](../listing/README.md). Never list them in the frontend.
