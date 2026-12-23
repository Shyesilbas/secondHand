import { API_ENDPOINTS } from '../../common/constants/apiEndpoints.js';
import { createCatalogAttributeQuery } from '../../listing/services/catalogAttributeQuery.js';

/** Attribute definitions of a vehicle type. */
export const vehicleAttributeQuery = createCatalogAttributeQuery('vehicle', API_ENDPOINTS.CATALOG.VEHICLE.ATTRIBUTES);
