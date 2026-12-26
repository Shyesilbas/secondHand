import { SECOND_MS, MINUTE_MS } from '../common/constants/time.js';

export const FAVORITE_LIST_QUERY = Object.freeze({
  STALE_MY_MS: 30 * SECOND_MS,
  STALE_USER_MS: MINUTE_MS,
  STALE_BY_ID_MS: 30 * SECOND_MS,
  STALE_POPULAR_MS: MINUTE_MS,
  STALE_CONTAINING_MS: 30 * SECOND_MS,
});

export const FAVORITE_LIST_PAGING = Object.freeze({
  PAGE: 0,
  MY_SIZE: 5,
  USER_SIZE: 5,
  POPULAR_SIZE: 10,
});

export const FAVORITE_LIST_LISTING_STATUS = Object.freeze({
  ACTIVE: 'ACTIVE',
  SOLD: 'SOLD',
});

export const FAVORITE_LIST_MODAL_LIMITS = Object.freeze({
  NAME_MAX: 100,
  DESCRIPTION_MAX: 500,
});
