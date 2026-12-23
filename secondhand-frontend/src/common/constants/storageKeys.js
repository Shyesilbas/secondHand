/**
 * Every browser storage key of the app. Changing a value drops what users already stored under the old one.
 * `COLOR_SCHEME` is also read by the inline script in index.html, before the bundle loads.
 */
export const STORAGE_KEYS = Object.freeze({
  USER: 'user',
  SESSION_ID: 'secondhand_session_id',
  COLOR_SCHEME: 'color-scheme',
  CART_COUNT: 'cartCount',
  CHECKOUT_EXPIRY: 'checkout_reservation_expiry',
  COMPARISON_ITEMS: 'comparison_items',
  RECENTLY_VIEWED: 'secondhand_recently_viewed',
  FORUM_THREAD_VISIBILITY: 'forum.threadAuthorVisibility',
  FORUM_COMMENT_VISIBILITY: 'forum.commentAuthorVisibility',
  auraStarted: (userId) => `aura.chat.started.${userId ?? 'anonymous'}`,
  auraMessages: (surface, userId) => `aura.chat.messages.${surface}.${userId ?? 'anonymous'}`,
  listingDraft: (listingType) => `listing_draft_${listingType}`,
  listingDraftStep: (listingType) => `listing_draft_${listingType}_step`,
});
