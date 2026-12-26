import { MINUTE_MS, SECOND_MS } from '../common/constants/time.js';

export const CHAT_DEFAULTS = Object.freeze({
  MESSAGE_PAGE: 0,
  MESSAGE_PAGE_SIZE: 20,
  ROOM_PAGE_SIZE: 20,
  ROOM_STALE_TIME_MS: MINUTE_MS,
  ROOM_CACHE_TIME_MS: 30 * MINUTE_MS,
  MESSAGE_CACHE_TIME_MS: 15 * MINUTE_MS,
  MARK_READ_DELAY_MS: SECOND_MS,
  SCROLL_DELAY_MS: 50,
});

export const CHAT_ROOM_TYPES = Object.freeze({
  LISTING: 'LISTING',
  DIRECT: 'DIRECT',
});

export const CHAT_MESSAGE_TYPES = Object.freeze({
  TEXT: 'TEXT',
});
