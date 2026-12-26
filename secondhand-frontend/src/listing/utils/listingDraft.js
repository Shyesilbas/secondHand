import { DAY_MS } from '../../common/constants/time.js';
import { STORAGE_KEYS } from '../../common/constants/storageKeys.js';
import { cacheService } from '../../common/services/cacheService.js';
import { getCreateFlowSelectorSteps } from '../config/listingConfig.js';

/**
 * Unfinished create form, kept in this browser per account and category until it is submitted or discarded:
 * `{ selection, data, step }`, where `selection` holds the answers of the category screen it was started with.
 */
const DRAFT_TTL_MS = 30 * DAY_MS;
// Fields only the seller fills in; without one of them there is nothing worth restoring.
const TYPED_FIELDS = ['title', 'description', 'price', 'imageUrl'];

export const readListingDraft = (userId, listingType) => {
  const draft = cacheService.get(STORAGE_KEYS.listingDraft(userId, listingType), { ttlMs: DRAFT_TTL_MS });
  return draft?.selection && draft?.data ? draft : null;
};

export const removeListingDraft = (userId, listingType) => {
  cacheService.remove(STORAGE_KEYS.listingDraft(userId, listingType));
};

export const saveListingDraft = (userId, listingType, draft) => {
  if (TYPED_FIELDS.some((field) => String(draft.data?.[field] || '').trim())) {
    cacheService.set(STORAGE_KEYS.listingDraft(userId, listingType), draft);
  } else {
    removeListingDraft(userId, listingType);
  }
};

/** Whether both selections answer the category screen the same way. */
export const isSameSelection = (listingType, a, b) =>
  getCreateFlowSelectorSteps(listingType).every(
    ({ initialDataKey: key }) => String(a?.[key] ?? '') === String(b?.[key] ?? ''),
  );
