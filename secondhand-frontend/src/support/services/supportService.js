import { get, post } from '../../common/services/api/request.js';
import { API_ENDPOINTS } from '../../common/constants/apiEndpoints.js';

export const supportService = {
  create: (body) => post(API_ENDPOINTS.SUPPORT_REQUESTS.CREATE, body),
  listMine: ({ orderId, paymentId, sanctionId, page = 0, size = 20 } = {}) => {
    const params = { page, size };
    if (orderId) params.orderId = orderId;
    if (paymentId) params.paymentId = paymentId;
    if (sanctionId) params.sanctionId = sanctionId;
    return get(API_ENDPOINTS.SUPPORT_REQUESTS.MINE, { params });
  },
};
