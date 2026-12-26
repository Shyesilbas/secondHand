import { API_ENDPOINTS } from '../../common/constants/apiEndpoints.js';
import { createCatalogAttributeQuery } from '../../listing/services/catalogAttributeQuery.js';

/** Condition attributes of a clothing type, scoped by the type's group. */
export const clothingAttributeQuery = createCatalogAttributeQuery(
  'clothing',
  API_ENDPOINTS.CATALOG.CLOTHING.ATTRIBUTES,
);
