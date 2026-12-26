import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../services/adminApi.js';
import { adminCouponApi } from '../services/adminCouponApi.js';
import { ADMIN_QUERY_KEYS as K } from '../constants/adminQueryKeys.js';
import { SECOND_MS } from '../../common/constants/time.js';

/**
 * Work queues (tasks, help requests, moderation, sanctions, the dashboard) poll while the admin tab is visible,
 * so newly routed work shows up without a reload. React Query pauses the interval in a background tab.
 */
export const ADMIN_LIVE_REFRESH_MS = 30 * SECOND_MS;
const LIVE = { refetchInterval: ADMIN_LIVE_REFRESH_MS };

const useList = (key, fn, options = {}) =>
  useQuery({ queryKey: key, queryFn: fn, placeholderData: keepPreviousData, staleTime: 15 * SECOND_MS, ...options });

/** Sidebar attention counts (overdue help requests, pending appeals and approvals, failed outbox events). */
export const useAdminNavCounts = () =>
  useQuery({ queryKey: K.navCounts, queryFn: adminApi.getNavCounts, staleTime: 15 * SECOND_MS, ...LIVE });

export const useAdminAccounts = () =>
  useQuery({ queryKey: K.accounts, queryFn: adminApi.listAccounts, staleTime: 30 * SECOND_MS });

export const useAdminAccountMonthlyStats = (id) =>
  useQuery({
    queryKey: K.accountMonthlyStats(id),
    queryFn: () => adminApi.getAccountMonthlyStats(id),
    enabled: Boolean(id),
  });

export const useAdminTasks = (filters) => useList(K.taskList(filters), () => adminApi.listTasks(filters), LIVE);

export const useAdminUsers = (filters) => useList(K.userList(filters), () => adminApi.listUsers(filters));

export const useAdminUserDetail = (id) =>
  useQuery({ queryKey: K.userDetail(id), queryFn: () => adminApi.getUserDetail(id), enabled: Boolean(id) });

export const useAdminListings = (filters) => useList(K.listingList(filters), () => adminApi.listListings(filters));

export const useAdminComplaints = (filters, options) =>
  useList(K.complaintList(filters), () => adminApi.listComplaints(filters), { ...LIVE, ...options });

export const useAdminAppeals = (filters, options) =>
  useList(K.appealList(filters), () => adminApi.listAppeals(filters), { ...LIVE, ...options });

export const useAdminComplaintCase = (id) =>
  useQuery({ queryKey: K.complaintCase(id), queryFn: () => adminApi.getComplaintCase(id), enabled: Boolean(id) });

export const useAdminOrders = (filters, options) =>
  useList(K.orderList(filters), () => adminApi.listOrders(filters), options);

export const useAdminOrderDetail = (orderNumber) =>
  useQuery({
    queryKey: K.orderDetail(orderNumber),
    queryFn: () => adminApi.getOrderDetail(orderNumber),
    enabled: Boolean(orderNumber),
  });

export const useAdminSupportRequests = (filters, options) =>
  useList(K.supportList(filters), () => adminApi.listSupportRequests(filters), { ...LIVE, ...options });

export const useAdminSupportDetail = (id) =>
  useQuery({ queryKey: K.supportDetail(id), queryFn: () => adminApi.getSupportRequest(id), enabled: Boolean(id) });

export const useAdminSanctions = (filters) =>
  useList(K.sanctionList(filters), () => adminApi.listSanctions(filters), LIVE);

export const useAdminSanctionStats = () =>
  useQuery({ queryKey: K.sanctionStats, queryFn: adminApi.getSanctionStats, staleTime: 15 * SECOND_MS, ...LIVE });

export const useAdminAuditLogs = (filters) => useList(K.auditLogList(filters), () => adminApi.listAuditLogs(filters));

export const useAdminOutboxSummary = () =>
  useQuery({ queryKey: K.outboxSummary, queryFn: adminApi.getOutboxSummary, staleTime: 15 * SECOND_MS, ...LIVE });

export const useAdminOutboxEvents = (filters) =>
  useList(K.outboxList(filters), () => adminApi.listOutboxEvents(filters), { staleTime: 10 * SECOND_MS, ...LIVE });

export const useAdminCoupons = () =>
  useQuery({
    queryKey: K.coupons,
    queryFn: adminCouponApi.list,
    select: (d) => (Array.isArray(d) ? d : []),
    staleTime: 30 * SECOND_MS,
  });

export const useCouponAudienceStats = (audience, days, enabled) =>
  useQuery({
    queryKey: K.couponAudienceStats(audience, days),
    queryFn: () => adminCouponApi.audienceStats(audience, days),
    enabled,
    staleTime: 15 * SECOND_MS,
  });

export const useSanctionRecommendation = (userId, reasonCategory, enabled = true) =>
  useQuery({
    queryKey: K.sanctionRecommendation(userId, reasonCategory),
    queryFn: () => adminApi.getSanctionRecommendation(userId, reasonCategory),
    enabled: Boolean(userId && reasonCategory) && enabled,
    staleTime: 30 * SECOND_MS,
  });

/**
 * Admin writes touch several views at once (task queue, the record, dashboard counters, own profile),
 * so every mutation refreshes the whole admin tree except the session.
 */
export const useAdminMutation = (mutationFn, options = {}) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    ...options,
    // An admin decision can touch any admin view (task, record, counters), so every admin query is marked
    // stale, but only the ones on screen refetch, and the caller (closing a modal, a toast) does not wait.
    onSuccess: (data, variables, context) => {
      qc.invalidateQueries({
        predicate: (q) => q.queryKey[0] === 'admin' && q.queryKey[1] !== 'auth',
        refetchType: 'active',
      });
      qc.invalidateQueries({ queryKey: K.me, refetchType: 'active' });
      options.onSuccess?.(data, variables, context);
    },
  });
};
