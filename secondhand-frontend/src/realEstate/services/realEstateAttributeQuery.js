import { API_ENDPOINTS } from '../../common/constants/apiEndpoints.js';
import { createCatalogAttributeQuery } from '../../listing/services/catalogAttributeQuery.js';

/** Attribute definitions of a property type, scoped by the type's category. */
export const realEstateAttributeQuery = createCatalogAttributeQuery(
  'real-estate',
  API_ENDPOINTS.CATALOG.REAL_ESTATE.ATTRIBUTES,
);
