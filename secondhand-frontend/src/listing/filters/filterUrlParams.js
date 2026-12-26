import { getListingConfig } from '../config/listingConfig.js';
import { readListingCategory } from '../config/listingTypeMeta.js';
import { getDefaultFiltersForType } from '../hooks/utils/filterDefaults.js';
import { LISTING_DEFAULTS, LISTING_SORT_FIELDS, LISTING_STATUSES } from '../types/index.js';
import { getMaxKey, getMinKey } from './filterRangeKeys.js';

/**
 * The listing pages keep their whole state in the URL, so Back, refresh and a shared link reopen the same list:
 * `category`, `q`, `page` (1-based), `sort` (`price-asc`), `status` (My Listings) and one parameter per filter
 * under its filter key; a multi-select repeats its parameter. Values equal to the default are left out, and a
 * default the user cleared (e.g. the year range) is kept as an empty parameter.
 */
const LOCATION_KEYS = ['cityKey', 'city', 'districtKey', 'district', 'neighborhoodKey'];
const TEXT_KEYS = [...LOCATION_KEYS, 'currency'];
const PRICE_KEYS = ['minPrice', 'maxPrice'];

const isBlank = (value) => value === null || value === undefined || value === '';
const configFields = (category) => (category ? getListingConfig(category)?.filterConfig?.getFields?.() : null) || [];

const readPage = (params) => {
  const page = Number.parseInt(params.get('page'), 10);
  return page >= 1 ? page - 1 : LISTING_DEFAULTS.PAGE;
};

const readNumber = (params, key, fallback) => {
  if (!params.has(key)) return fallback;
  const raw = params.get(key);
  if (raw === '') return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
};

const readSort = (params) => {
  const [field, direction] = String(params.get('sort') || '').split('-');
  const valid = Object.values(LISTING_SORT_FIELDS).includes(field) && ['asc', 'desc'].includes(direction);
  return valid ? { sortBy: field, sortDirection: direction.toUpperCase() } : {};
};

const readField = (params, field, defaults) => {
  const { key, type } = field;
  if (type === 'enum') {
    const values = params.getAll(key).filter(Boolean);
    if (!values.length) return {};
    return { [key]: field.multiple === false ? values[0] : values };
  }
  if (type === 'numericRange') {
    return Object.fromEntries([getMinKey(key), getMaxKey(key)].map((k) => [k, readNumber(params, k, defaults[k])]));
  }
  if (type === 'boolean') {
    const raw = params.get(key);
    return raw === 'true' || raw === 'false' ? { [key]: raw === 'true' } : {};
  }
  const keys = type === 'dateRange' ? [getMinKey(key), getMaxKey(key)] : [key];
  return Object.fromEntries(keys.filter((k) => params.get(k)).map((k) => [k, params.get(k)]));
};

/** URL search string -> `{ category, status, filters }` in the shape the filter drawer and the API payload use. */
export const parseListingSearch = (search, mode = 'browse') => {
  const params = new URLSearchParams(search || '');
  const category = readListingCategory(params);
  const page = readPage(params);
  const title = params.get('q')?.trim() || null;

  if (mode === 'mine') {
    const status = params.get('status');
    return {
      category,
      status: LISTING_STATUSES.some(({ value }) => value === status) ? status : null,
      filters: { page, size: LISTING_DEFAULTS.FILTER_PAGE_SIZE, listingType: category, title },
    };
  }

  const defaults = getDefaultFiltersForType(category);
  const filters = { ...defaults, page, title, ...readSort(params) };
  TEXT_KEYS.forEach((key) => {
    const value = params.get(key);
    if (value) filters[key] = value;
  });
  PRICE_KEYS.forEach((key) => {
    const value = readNumber(params, key, defaults[key]);
    if (value > 0) filters[key] = value;
  });
  configFields(category).forEach((field) => Object.assign(filters, readField(params, field, defaults)));
  return { category, status: null, filters };
};

const appendFilters = (params, category, filters) => {
  const defaults = getDefaultFiltersForType(category);
  const appendValue = (key) => {
    const value = filters[key];
    if (value === undefined || value === defaults[key]) return;
    if (!isBlank(value)) params.append(key, String(value));
    else if (!isBlank(defaults[key])) params.append(key, '');
  };

  TEXT_KEYS.forEach((key) => {
    if (!isBlank(filters[key])) params.append(key, filters[key]);
  });
  PRICE_KEYS.forEach((key) => {
    if (Number(filters[key]) > 0) params.append(key, String(filters[key]));
  });
  configFields(category).forEach(({ key, type }) => {
    if (type === 'enum')
      [filters[key]]
        .flat()
        .filter((v) => !isBlank(v))
        .forEach((v) => params.append(key, String(v)));
    else if (type === 'numericRange' || type === 'dateRange') [getMinKey(key), getMaxKey(key)].forEach(appendValue);
    else appendValue(key);
  });
};

/** Inverse of `parseListingSearch`. */
export const buildListingSearch = ({ category, status = null, filters }, mode = 'browse') => {
  const params = new URLSearchParams();
  if (category) params.set('category', category);
  if (!isBlank(filters.title)) params.set('q', filters.title);
  if (mode === 'mine') {
    if (status) params.set('status', status);
  } else {
    appendFilters(params, category, filters);
    const { sortBy = LISTING_DEFAULTS.SORT_BY, sortDirection = LISTING_DEFAULTS.SORT_DIRECTION } = filters;
    if (sortBy !== LISTING_DEFAULTS.SORT_BY || sortDirection !== LISTING_DEFAULTS.SORT_DIRECTION) {
      params.set('sort', `${sortBy}-${sortDirection.toLowerCase()}`);
    }
  }
  if (filters.page > 0) params.set('page', String(filters.page + 1));
  return params;
};

/** True when a filter narrows the list beyond its category, search term and defaults. */
export const hasUrlFilters = (category, filters) => {
  const params = new URLSearchParams();
  appendFilters(params, category, filters);
  return params.toString() !== '';
};
