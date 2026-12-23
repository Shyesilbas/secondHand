export const getLastUpdateInfo = (order) => {
 const status = order?.status;
 const updatedAt = order?.updatedAt ?? order?.createdAt;
 return { status, updatedAt };
};

/**
 * True when the backend lists `action` in the order's `allowedActions` for the current viewer.
 * The backend derives the list from the same policies that guard the endpoints; never infer an
 * action from the status here.
 */
export const hasOrderAction = (order, action) =>
 Array.isArray(order?.allowedActions) && order.allowedActions.includes(action);
