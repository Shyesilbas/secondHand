import { get } from '../../common/services/api/request.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { MINUTE_MS } from '../../common/constants/time.js';

/** Catalog data only changes with a deploy, so it stays fresh for a while and in memory for longer. */
export const CATALOG_QUERY_TIMES = Object.freeze({ staleTime: 5 * MINUTE_MS, gcTime: 30 * MINUTE_MS });

/**
 * Builds the React Query options for the attribute definitions of a type (`/catalog/<vertical>/attributes`).
 * The listing form and the listing detail page use the same options, so both share one cached request per type.
 */
export const createCatalogAttributeQuery = (vertical, endpoint) => (typeId) => ({
  queryKey: QUERY_KEYS.catalog.attributes(vertical, typeId),
  queryFn: () => get(endpoint(typeId)),
  enabled: Boolean(typeId),
  ...CATALOG_QUERY_TIMES,
});
