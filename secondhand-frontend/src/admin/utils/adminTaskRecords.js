import { ROUTES } from '../../common/constants/routes.js';

/** Where the decision for a record-backed task is taken. */
export const recordRoute = (task) => {
  if (!task.referenceId) return null;
  if (task.referenceType === 'COMPLAINT' || task.referenceType === 'COMPLAINT_APPEAL') {
    return ROUTES.ADMIN_COMPLAINT_CASE(task.referenceId);
  }
  if (task.referenceType === 'SUPPORT_REQUEST') return ROUTES.ADMIN_SUPPORT_DETAIL(task.referenceId);
  if (task.referenceType === 'SANCTION_APPROVAL') {
    const no = task.reference?.label;
    return no
      ? `${ROUTES.ADMIN_SANCTIONS}?query=${encodeURIComponent(no)}`
      : `${ROUTES.ADMIN_SANCTIONS}?status=PENDING_APPROVAL`;
  }
  return null;
};

const REFERENCE_STATUS_GROUP = {
  COMPLAINT_APPEAL: 'appealStatus',
  SUPPORT_REQUEST: 'supportStatus',
  SANCTION_APPROVAL: 'sanctionStatus',
};
/** Label group for the state of a task's record. */
export const referenceGroup = (task) => REFERENCE_STATUS_GROUP[task.referenceType] || 'complaintStatus';
