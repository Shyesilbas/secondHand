import { API_ENDPOINTS } from '../../common/constants/apiEndpoints.js';
import { createCatalogAttributeQuery } from '../../listing/services/catalogAttributeQuery.js';

/** Condition attributes of an electronic type. */
export const electronicAttributeQuery = createCatalogAttributeQuery(
  'electronics',
  API_ENDPOINTS.CATALOG.ELECTRONICS.ATTRIBUTES,
);
