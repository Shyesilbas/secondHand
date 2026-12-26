import { get, patch, post, put } from '../../common/services/api/request.js';
import { OPEN_STATUS_FILTER } from '../constants/adminLabels.js';
import { API_ENDPOINTS } from '../../common/constants/apiEndpoints.js';

// Drops empty filters so the URL only carries what the admin chose.
const compact = (params) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false),
  );

// The "open" status filter (OPEN_STATUS_FILTER) asks the backend for every unfinished status, the same set the
// dashboard counts; any other value is a single status.
const statusParams = (status) => (status === OPEN_STATUS_FILTER ? { open: true } : { status });

export const adminApi = {
  login: (body) => post(API_ENDPOINTS.ADMIN_AUTH.LOGIN, body),
  logout: () => post(API_ENDPOINTS.ADMIN_AUTH.LOGOUT),
  getMe: () => get(API_ENDPOINTS.ADMIN_AUTH.ME),

  getNavCounts: () => get(API_ENDPOINTS.ADMIN_NAV_COUNTS),

  listAccounts: () => get(API_ENDPOINTS.ADMIN_ACCOUNTS.LIST),
  createAccount: (body) => post(API_ENDPOINTS.ADMIN_ACCOUNTS.CREATE, body),
  updateMyAvailability: (availability) => put(API_ENDPOINTS.ADMIN_ACCOUNTS.MY_AVAILABILITY, { availability }),
  updateAccountStatus: (id, body) => put(API_ENDPOINTS.ADMIN_ACCOUNTS.STATUS(id), body),
  getAccountMonthlyStats: (id) => get(API_ENDPOINTS.ADMIN_ACCOUNTS.MONTHLY_STATS(id)),

  listTasks: ({
    status,
    open = false,
    taskType,
    mineOnly = false,
    unassignedOnly = false,
    assignedAdminId,
    referenceType,
    referenceId,
    page = 0,
    size = 20,
  } = {}) =>
    get(API_ENDPOINTS.ADMIN_TASKS.LIST, {
      params: compact({
        page,
        size,
        mineOnly,
        unassignedOnly,
        status,
        open,
        taskType,
        assignedAdminId,
        referenceType,
        referenceId,
      }),
    }),

  createTask: (body) => post(API_ENDPOINTS.ADMIN_TASKS.CREATE, body),
  getTask: (id) => get(API_ENDPOINTS.ADMIN_TASKS.DETAIL(id)),
  assignTask: (id, body) => post(API_ENDPOINTS.ADMIN_TASKS.ASSIGN(id), body),
  claimTask: (id) => post(API_ENDPOINTS.ADMIN_TASKS.CLAIM(id)),
  closeTask: (id, body) => post(API_ENDPOINTS.ADMIN_TASKS.CLOSE(id), body),

  getOutboxSummary: () => get(API_ENDPOINTS.ADMIN_OUTBOX.SUMMARY),

  listOutboxEvents: ({ type = 'PAYMENT', status, aggregateId, page = 0, size = 20 } = {}) => {
    const params = { type, page, size };
    if (status) {
      params.status = status;
    }
    if (aggregateId && aggregateId.trim()) {
      params.aggregateId = aggregateId.trim();
    }
    return get(API_ENDPOINTS.ADMIN_OUTBOX.LIST, { params });
  },

  requeueOutboxEvent: (type, eventId) => post(API_ENDPOINTS.ADMIN_OUTBOX.REQUEUE(type, eventId)),

  listAuditLogs: ({ email, eventType, page = 0, size = 20 } = {}) => {
    const params = { page, size };
    if (email && email.trim()) {
      return get(API_ENDPOINTS.ADMIN_AUDIT.BY_USER_EMAIL(email.trim()), { params });
    }
    if (eventType && eventType.trim()) {
      return get(API_ENDPOINTS.ADMIN_AUDIT.BY_EVENT_TYPE(eventType.trim()), { params });
    }
    return get(API_ENDPOINTS.ADMIN_AUDIT.RECENT, { params });
  },

  listUsers: ({ query, status, restricted, page = 0, size = 20 } = {}) =>
    get(API_ENDPOINTS.ADMIN_USERS.LIST, {
      params: compact({ page, size, query: query?.trim(), status, restricted: restricted || undefined }),
    }),

  getUserDetail: (id) => get(API_ENDPOINTS.ADMIN_USERS.DETAIL(id)),

  listSupportRequests: ({ status, category, userId, orderId, query, page = 0, size = 20 } = {}) =>
    get(API_ENDPOINTS.ADMIN_SUPPORT.LIST, {
      params: compact({ page, size, ...statusParams(status), category, userId, orderId, query: query?.trim() }),
    }),

  getSupportRequest: (id) => get(API_ENDPOINTS.ADMIN_SUPPORT.DETAIL(id)),
  resolveSupportRequest: (id, response) => post(API_ENDPOINTS.ADMIN_SUPPORT.RESOLVE(id), { response }),

  applySanction: (userId, body) => post(API_ENDPOINTS.ADMIN_USERS.SANCTIONS(userId), body),
  changeSanctionEnd: (id, body) => patch(API_ENDPOINTS.ADMIN_SANCTIONS.UPDATE(id), body),
  liftSanction: (id, body) => post(API_ENDPOINTS.ADMIN_SANCTIONS.LIFT(id), body),
  approveSanction: (id, note) => post(API_ENDPOINTS.ADMIN_SANCTIONS.APPROVE(id), { note }),
  rejectSanction: (id, note) => post(API_ENDPOINTS.ADMIN_SANCTIONS.REJECT(id), { note }),
  getSanctionRecommendation: (userId, reasonCategory) =>
    get(API_ENDPOINTS.ADMIN_USERS.SANCTION_RECOMMENDATION(userId), { params: { reasonCategory } }),
  listSanctions: ({
    status,
    source,
    reasonCategory,
    accountBlock,
    endingSoon,
    policyDeviation,
    query,
    page = 0,
    size = 20,
  } = {}) =>
    get(API_ENDPOINTS.ADMIN_SANCTIONS.LIST, {
      params: compact({
        page,
        size,
        status,
        source,
        reasonCategory,
        accountBlock,
        endingSoon,
        policyDeviation,
        q: query?.trim(),
      }),
    }),
  getSanctionStats: () => get(API_ENDPOINTS.ADMIN_SANCTIONS.STATS),

  revokeUserSessions: (id, body) => post(API_ENDPOINTS.ADMIN_USERS.REVOKE_SESSIONS(id), body),

  listListings: ({ query, status, type, sellerId, page = 0, size = 20 } = {}) =>
    get(API_ENDPOINTS.ADMIN_LISTINGS.LIST, {
      params: compact({ page, size, query: query?.trim(), status, type, sellerId }),
    }),

  deactivateListing: (id, body) => put(API_ENDPOINTS.ADMIN_LISTINGS.DEACTIVATE(id), body),

  listComplaints: ({ status, userId, listingId, page = 0, size = 20 } = {}) =>
    get(API_ENDPOINTS.ADMIN_MODERATION.COMPLAINTS, {
      params: compact({ page, size, ...statusParams(status), userId, listingId }),
    }),

  getComplaintCase: (complaintId) => get(API_ENDPOINTS.ADMIN_MODERATION.COMPLAINT_CASE(complaintId)),

  applyComplaintNextStep: (complaintId, body) =>
    post(API_ENDPOINTS.ADMIN_MODERATION.COMPLAINT_APPLY_NEXT_STEP(complaintId), body),

  listAppeals: ({ status, userId, page = 0, size = 20 } = {}) =>
    get(API_ENDPOINTS.ADMIN_MODERATION.APPEALS, { params: compact({ page, size, status, userId }) }),

  decideAppeal: (complaintId, body) => post(API_ENDPOINTS.ADMIN_MODERATION.APPEAL_DECISION(complaintId), body),

  listOrders: ({ orderNumber, status, paymentStatus, buyerId, sellerId, page = 0, size = 20 } = {}) =>
    get(API_ENDPOINTS.ADMIN_ORDERS.LIST, {
      params: compact({ page, size, orderNumber: orderNumber?.trim(), status, paymentStatus, buyerId, sellerId }),
    }),

  getOrderDetail: (orderNumber) => get(API_ENDPOINTS.ADMIN_ORDERS.DETAIL(orderNumber)),

  sendSystemBroadcast: (body) => post(API_ENDPOINTS.ADMIN_ANNOUNCEMENTS.BROADCAST, body),

  sendCommissionAnnouncement: () => post(API_ENDPOINTS.ADMIN_ANNOUNCEMENTS.COMMISSION),
};
