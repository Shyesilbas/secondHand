import { ROUTES } from '../../common/constants/routes.js';
import { ORDER_VIEW_MODES } from '../constants/orderUiConstants.js';

export const orderDetailPath = (orderId, viewMode) =>
  (viewMode === ORDER_VIEW_MODES.SELLER ? ROUTES.SOLD_ORDER_DETAIL(orderId) : ROUTES.MY_ORDER_DETAIL(orderId));

/** The buyer's own name for the order, else its first item. */
export const getOrderTitle = (order, t) =>
  order?.name || order?.orderItems?.[0]?.listing?.title || t('orders_ui_title_fallback', 'Siparişiniz');

export const getBuyerName = (order) => [order?.buyerName, order?.buyerSurname].filter(Boolean).join(' ');
