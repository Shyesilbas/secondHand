import { get } from '../../common/services/api/request.js';
import { API_ENDPOINTS } from '../../common/constants/apiEndpoints.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { CATALOG_QUERY_TIMES, createCatalogAttributeQuery } from '../../listing/services/catalogAttributeQuery.js';

const MIN_QUERY_LENGTH = 2;

/** Digits and X only, as typed in an ISBN field ("978-605-..." -> "978605..."). */
export const compactIsbn = (value) =>
  String(value ?? '')
    .replace(/[\s-]/g, '')
    .toUpperCase();

const looksLikeIsbn = (value) => /^(\d{9}[\dX]|\d{13})$/.test(compactIsbn(value));

/**
 * React Query options for the book catalog lookup of the listing form: an ISBN-10/13 goes to the ISBN endpoint,
 * anything else searches titles and authors (`/catalog/books/search`). Both return a list of editions.
 */
export const bookEditionLookupQuery = (term) => {
  const q = String(term ?? '').trim();
  const isbn = looksLikeIsbn(q);
  return {
    queryKey: QUERY_KEYS.catalog.bookLookup(
      isbn ? 'isbn' : 'search',
      isbn ? compactIsbn(q) : q.toLocaleLowerCase('tr'),
    ),
    queryFn: () =>
      get(isbn ? API_ENDPOINTS.CATALOG.BOOKS.EDITIONS_BY_ISBN(compactIsbn(q)) : API_ENDPOINTS.CATALOG.BOOKS.SEARCH(q)),
    enabled: q.length >= MIN_QUERY_LENGTH,
    ...CATALOG_QUERY_TIMES,
  };
};

/** Attribute definitions of a book type (usage marks; solved pages for test books). */
export const bookAttributeQuery = createCatalogAttributeQuery('books', API_ENDPOINTS.CATALOG.BOOKS.ATTRIBUTES);
