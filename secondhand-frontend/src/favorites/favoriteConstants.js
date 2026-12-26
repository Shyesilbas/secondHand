import { MINUTE_MS } from '../common/constants/time.js';

export const FAVORITE_DEFAULTS = Object.freeze({
  PAGE: 0,
  PAGE_SIZE: 20,
  STALE_TIME_MS: 5 * MINUTE_MS,
  GC_TIME_MS: 30 * MINUTE_MS,
});

export const FAVORITES_PAGE_TABS = Object.freeze({
  FAVORITES: 'favorites',
  LISTS: 'lists',
});
