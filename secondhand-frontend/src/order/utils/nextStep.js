import { hasOrderAction } from '../orderConstants.js';
import { ORDER_ACTIONS, ORDER_STATUSES, ORDER_VIEW_MODES } from '../constants/orderUiConstants.js';

export const ORDER_NEXT_STEPS = Object.freeze({
  COMPLETE: 'COMPLETE',
  MEETUP_CODE: 'MEETUP_CODE',
  CONFIRM_HANDOVER: 'CONFIRM_HANDOVER',
  SHIP: 'SHIP',
  VERIFY_MEETUP: 'VERIFY_MEETUP',
  TRACK: 'TRACK',
  REVIEW: 'REVIEW',
});

const STEP = ORDER_NEXT_STEPS;

/** Steps the order waits on; the rest (tracking, review) are optional. Order = urgency. */
const BLOCKING_STEPS = [STEP.COMPLETE, STEP.CONFIRM_HANDOVER, STEP.SHIP, STEP.MEETUP_CODE, STEP.VERIFY_MEETUP];

/** The viewer's single next step on an order, read from the backend `allowedActions`; null when there is none. */
export const getOrderNextStep = (order, viewMode, { isReviewed = false } = {}) => {
  const can = (action) => hasOrderAction(order, action);
  if (viewMode === ORDER_VIEW_MODES.SELLER) {
    if (can(ORDER_ACTIONS.SHIP)) return STEP.SHIP;
    if (can(ORDER_ACTIONS.VERIFY_MEETUP)) return STEP.VERIFY_MEETUP;
    if (can(ORDER_ACTIONS.CONFIRM_HANDOVER)) return STEP.CONFIRM_HANDOVER;
    return null;
  }
  // A safe meetup is completed with CONFIRM_HANDOVER on the order page, never with the cargo confirmation.
  if (order?.deliveryMethod !== 'SAFE_MEETUP' && can(ORDER_ACTIONS.COMPLETE)) return STEP.COMPLETE;
  if (can(ORDER_ACTIONS.SHOW_MEETUP_CODE)) return STEP.MEETUP_CODE;
  if (can(ORDER_ACTIONS.CONFIRM_HANDOVER)) return STEP.CONFIRM_HANDOVER;
  if (order?.status === ORDER_STATUSES.SHIPPED && order.shipping) return STEP.TRACK;
  if (can(ORDER_ACTIONS.REVIEW) && !isReviewed) return STEP.REVIEW;
  return null;
};

/** Orders whose next step blocks progress, most urgent first: `[{ order, step }]`. */
export const pickPendingOrders = (orders, viewMode) =>
  (orders || [])
    .map((order) => ({ order, step: getOrderNextStep(order, viewMode) }))
    .filter(({ step }) => BLOCKING_STEPS.includes(step))
    .sort((a, b) => BLOCKING_STEPS.indexOf(a.step) - BLOCKING_STEPS.indexOf(b.step));
