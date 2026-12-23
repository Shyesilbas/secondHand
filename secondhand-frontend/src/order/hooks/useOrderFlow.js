import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { orderService } from '../services/orderService.js';
import { paymentService } from '../../payments/services/paymentService.js';
import { hasOrderAction } from '../orderConstants.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { orderItemIds, reviewItemKey, useOrderItemReviews } from './useOrderItemReviews.js';
import { useOrderSearch } from './useOrderSearch.js';
import {
 ORDER_ACTIONS,
 ORDER_DEFAULTS,
 ORDER_LIST_TABS,
 ORDER_TIME,
 ORDER_VIEW_MODES,
 getOrderTabStatuses,
} from '../constants/orderUiConstants.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';


const useOrdersListQuery = ({ mode, page, size, sort, direction, deliveryMethod, statuses, orderNumber }) => {
 const { user } = useAuthState();
 const queryClient = useQueryClient();
 const isSeller = mode === ORDER_VIEW_MODES.SELLER;

 const queryKey = useMemo(() => {
 const listParams = { page, size, sort, direction, deliveryMethod, statuses, orderNumber };
 return isSeller
 ? QUERY_KEYS.sellerOrders.list(user?.id, listParams)
 : QUERY_KEYS.orders.my(user?.id, listParams);
 }, [isSeller, user?.id, page, size, sort, direction, deliveryMethod, statuses, orderNumber]);

 const queryFn = useCallback(() => {
 const filters = { statuses, orderNumber };
 return isSeller
 ? orderService.sellerOrders(page, size, sort, direction, deliveryMethod, filters)
 : orderService.myOrders(page, size, sort, direction, deliveryMethod, filters);
 }, [isSeller, page, size, sort, direction, deliveryMethod, statuses, orderNumber]);

 const { data, isLoading, error } = useQuery({
 queryKey,
 queryFn,
 enabled: !!user?.id,
 staleTime: ORDER_TIME.ORDERS_LIST_STALE_MS,
 gcTime: ORDER_TIME.ORDERS_QUERY_GC_MS,
 refetchOnMount: 'always',
 placeholderData: keepPreviousData,
 });

 const countsQuery = useQuery({
 queryKey: isSeller
 ? QUERY_KEYS.sellerOrders.statusCounts(user?.id, deliveryMethod)
 : QUERY_KEYS.orders.myStatusCounts(user?.id, deliveryMethod),
 queryFn: () => (isSeller
 ? orderService.sellerOrderStatusCounts(deliveryMethod)
 : orderService.myOrderStatusCounts(deliveryMethod)),
 enabled: !!user?.id,
 staleTime: ORDER_TIME.ORDERS_LIST_STALE_MS,
 });

 const statusCounts = useMemo(() => {
 const counts = {};
 (countsQuery.data || []).forEach(({ status, count }) => {
 counts[status] = Number(count) || 0;
 });
 return counts;
 }, [countsQuery.data]);

 const refresh = useCallback(() => {
 // The open order's detail lives under `orders` for sellers too.
 queryClient.invalidateQueries({ queryKey: QUERY_KEYS.orders.all });
 if (isSeller) queryClient.invalidateQueries({ queryKey: QUERY_KEYS.sellerOrders.all });
 queryClient.invalidateQueries({ queryKey: QUERY_KEYS.escrow.all });
 queryClient.invalidateQueries({ queryKey: QUERY_KEYS.payments.all });
 }, [queryClient, isSeller]);

 return {
 data,
 loading: isLoading,
 error,
 refresh,
 statusCounts,
 countsLoaded: countsQuery.isSuccess,
 countsError: countsQuery.isError,
 };
};

export const usePendingEscrowAmount = (options = {}) => {
 const { t } = useTranslation();
 const { user } = useAuthState();
 const enabled = options.enabled !== false && !!user?.id;

 const { data, isLoading, error, refetch } = useQuery({
 queryKey: QUERY_KEYS.escrow.pending(user?.id),
 queryFn: async () => {
 const response = await orderService.getPendingEscrowAmount();
 return response.amount || 0;
 },
 enabled,
 staleTime: ORDER_TIME.PENDING_ESCROW_STALE_MS,
 gcTime: ORDER_TIME.ESCROW_QUERY_GC_MS,
 refetchInterval: ORDER_TIME.PENDING_ESCROW_REFRESH_MS,
 });

 return {
 pendingEscrowAmount: data ?? 0,
 isLoading,
 error: error ? getErrorMessage(error, t('pending_escrow_failed', 'Emanetteki tutar yüklenemedi.')) : null,
 refetch,
 };
};

export const useOrderFlow = ({
 viewMode = ORDER_VIEW_MODES.BUYER,
 initialPage = ORDER_DEFAULTS.INITIAL_PAGE,
 initialSize = ORDER_DEFAULTS.INITIAL_PAGE_SIZE,
 initialSortField = null,
 initialSortDirection = ORDER_DEFAULTS.SORT_DIRECTION,
}) => {
 const { t } = useTranslation();
 const mode = viewMode === ORDER_VIEW_MODES.SELLER ? ORDER_VIEW_MODES.SELLER : ORDER_VIEW_MODES.BUYER;
 const isBuyer = mode === ORDER_VIEW_MODES.BUYER;
 const notification = useNotification();
 const queryClient = useQueryClient();

 const [page, setPage] = useState(initialPage);
 const [size, setSize] = useState(initialSize);
 const [sortField, setSortField] = useState(initialSortField);
 const [sortDirection, setSortDirection] = useState(initialSortDirection);
 const [deliveryMethodFilter, setDeliveryMethod] = useState('ALL');
 const [activeTab, setActiveTabState] = useState(ORDER_LIST_TABS.ALL);

 const [selectedOrder, setSelectedOrder] = useState(null);
 const [receiptPayment, setReceiptPayment] = useState(null);
 const [quickReviewTarget, setQuickReviewTarget] = useState(null);

 const search = useOrderSearch();
 // A number search looks across every status, so the tab filter is ignored while it is active.
 const tabStatuses = useMemo(
 () => (search.isSearchMode ? [] : getOrderTabStatuses(activeTab, mode)),
 [activeTab, mode, search.isSearchMode]
 );
 const { data, loading, error, refresh, statusCounts, countsLoaded, countsError } = useOrdersListQuery({
 mode,
 page,
 size,
 sort: sortField,
 direction: sortDirection,
 deliveryMethod: deliveryMethodFilter,
 statuses: tabStatuses,
 orderNumber: search.orderNumber,
 });
 const escrow = usePendingEscrowAmount({ enabled: !isBuyer });

 const setDeliveryMethodFilter = useCallback((method) => {
 setDeliveryMethod(method);
 setPage(0);
 }, []);

 const setActiveTab = useCallback((tab) => {
 setActiveTabState(tab);
 setPage(0);
 }, []);

 const orders = useMemo(() => data?.content || [], [data]);

 /** Order count for a tab, summed from the per-status counts; null until counts load. */
 const getTabCount = useCallback((tab) => {
 if (!countsLoaded) return null;
 const statuses = getOrderTabStatuses(tab, mode);
 const keys = statuses.length ? statuses : Object.keys(statusCounts);
 return keys.reduce((sum, status) => sum + (statusCounts[status] || 0), 0);
 }, [countsLoaded, statusCounts, mode]);

 // Buyer list: which delivered orders already carry a review (first reviewed item is the summary).
 const reviewableOrders = useMemo(
 () => (isBuyer ? orders.filter((o) => hasOrderAction(o, ORDER_ACTIONS.REVIEW)) : []),
 [isBuyer, orders]
 );
 const reviewableItemIds = useMemo(() => orderItemIds(reviewableOrders), [reviewableOrders]);
 const { reviews: listReviews } = useOrderItemReviews(reviewableItemIds);
 const reviewedOrderSummaries = useMemo(() => {
 const summaries = {};
 reviewableOrders.forEach((order) => {
 const review = (order.orderItems || [])
 .map((item) => listReviews[reviewItemKey(item?.id ?? item?.orderItemId)])
 .find(Boolean);
 if (review) summaries[order.id] = { rating: review.rating, comment: review.comment };
 });
 return summaries;
 }, [reviewableOrders, listReviews]);

 const pagination = useMemo(
 () => ({
 number: data?.pageable?.pageNumber ?? data?.number ?? page,
 size: data?.pageable?.pageSize ?? data?.size ?? size,
 totalPages: data?.totalPages ?? 0,
 totalElements: data?.totalElements ?? 0,
 first: data?.first ?? true,
 last: data?.last ?? false,
 }),
 [data, page, size]
 );

 const loadPage = useCallback((newPage) => setPage(newPage), []);

 // A new order-number search starts from the first page.
 useEffect(() => {
 setPage(0);
 }, [search.orderNumber]);

 const fetchOrders = useCallback((newPage, newSize, newSort, newDirection) => {
 setPage(newPage);
 if (newSize !== undefined && newSize !== null) setSize(newSize);
 if (newSort !== undefined) setSortField(newSort);
 if (newDirection !== undefined) setSortDirection(newDirection);
 }, []);

 const openReceipt = useCallback(async (paymentReference) => {
 try {
 const payments = await paymentService.getMyPayments(ORDER_DEFAULTS.INITIAL_PAGE, ORDER_DEFAULTS.SEARCH_PAYMENT_FETCH_SIZE);
 const payment = (payments.content || []).find((p) => String(p.paymentId) === String(paymentReference));
 if (payment) setReceiptPayment(payment);
 else notification.showError(t('receipt', 'Makbuz'), t('order_msg_receipt_not_found', 'Bu ödemenin makbuzu son ödemeleriniz arasında bulunamadı.'));
 } catch (err) {
 notification.showError(t('receipt', 'Makbuz'), getErrorMessage(err, t('order_msg_receipt_load_failed', 'Makbuz yüklenemedi. Lütfen tekrar deneyin.')));
 }
 }, [notification, t]);

 const closeReceipt = useCallback(() => setReceiptPayment(null), []);
 const closeOrderModal = useCallback(() => setSelectedOrder(null), []);
 const closeQuickReview = useCallback(() => setQuickReviewTarget(null), []);

 const openQuickReviewForOrder = useCallback((order) => {
 const unrated = isBuyer && (order?.orderItems || []).find((item) => {
 const key = reviewItemKey(item?.id);
 return key && !listReviews[key];
 });
 if (unrated) setQuickReviewTarget({ orderItem: unrated, orderId: order.id });
 else setSelectedOrder(order);
 }, [isBuyer, listReviews]);

 // `refresh` covers the order list, detail and item reviews; profile reviews and rating stats have their own key.
 const handleReviewSuccess = useCallback(() => {
 queryClient.invalidateQueries({ queryKey: QUERY_KEYS.reviews.all });
 refresh();
 }, [queryClient, refresh]);

 const handleQuickReviewCreated = useCallback((payload) => {
 notification.showSuccess(
 t('order_msg_review_submitted_title', 'Değerlendirmeniz gönderildi'),
 payload?.comment?.trim() ? t('order_msg_review_submitted_with_comment', 'Teşekkürler, yorumunuz kaydedildi.') : t('order_msg_review_submitted_rating_only', 'Puanınız için teşekkürler.')
 );
 handleReviewSuccess();
 }, [handleReviewSuccess, notification, t]);

 const completeOrder = useCallback((orderId, e) => {
 e?.stopPropagation?.();
 notification.showConfirmation(
 t('order_msg_confirm_order_modal_title', 'Siparişi onaylıyor musunuz?'),
 t('order_msg_confirm_order_modal_body', 'Siparişi teslim aldığınızı onaylamak üzeresiniz. Onayladıktan sonra bu ekrandan siparişi iptal edemez veya iade talep edemezsiniz. Devam etmeden önce üründen memnun olduğunuzdan emin olun.'),
 async () => {
 try {
 await orderService.completeOrder(orderId);
 refresh();
 } catch (err) {
 notification.showError(null, getErrorMessage(err, t('order_msg_complete_order_failed', 'Sipariş onaylanamadı.')));
 }
 },
 { confirmLabel: t('order_msg_confirm_order_button', 'Siparişi onayla'), cancelLabel: t('order_msg_cancel_order_button', 'Vazgeç') }
 );
 }, [notification, refresh, t]);

 const refreshAll = useCallback(() => {
 refresh();
 if (!isBuyer) escrow.refetch();
 }, [refresh, escrow, isBuyer]);

 return {
 viewMode,
 orders,
 loading,
 error: error ? getErrorMessage(error, t('orders_load_failed', 'Siparişler yüklenemedi')) : null,
 pagination,
 deliveryMethodFilter,
 setDeliveryMethodFilter,
 sortField,
 sortDirection,
 loadPage,
 fetchOrders,
 refreshAll,
 search,
 tabs: { activeTab, setActiveTab, getTabCount, statusCounts, countsError },
 modal: {
 selectedOrder,
 orderModalOpen: !!selectedOrder,
 openOrderModal: setSelectedOrder,
 closeOrderModal,
 },
 receipt: {
 receiptOpen: !!receiptPayment,
 receiptPayment,
 openReceipt,
 closeReceipt,
 },
 reviews: { reviewedOrderSummaries },
 reviewQuick: {
 isOpen: !!quickReviewTarget,
 target: quickReviewTarget,
 openForOrder: openQuickReviewForOrder,
 close: closeQuickReview,
 onReviewCreated: handleQuickReviewCreated,
 },
 actions: {
 handleReviewSuccess,
 completeOrder,
 },
 escrow,
 };
};
