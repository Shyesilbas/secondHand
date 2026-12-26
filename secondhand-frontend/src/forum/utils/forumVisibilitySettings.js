import { FORUM_AUTHOR_VISIBILITY } from '../forumConstants.js';
import { STORAGE_KEYS } from '../../common/constants/storageKeys.js';

const normalizeVisibility = (value) => {
  if (value === FORUM_AUTHOR_VISIBILITY.DISPLAY_NAME) return FORUM_AUTHOR_VISIBILITY.DISPLAY_NAME;
  return FORUM_AUTHOR_VISIBILITY.ANONYMOUS;
};

const safeGet = (key) => {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
};

const safeSet = (key, value) => {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage?.setItem(key, String(value));
  } catch {
    return;
  }
};

export const getForumVisibilitySettings = () => {
  const threadRaw = safeGet(STORAGE_KEYS.FORUM_THREAD_VISIBILITY);
  const commentRaw = safeGet(STORAGE_KEYS.FORUM_COMMENT_VISIBILITY);
  return {
    threadAuthorVisibility: normalizeVisibility(threadRaw),
    commentAuthorVisibility: normalizeVisibility(commentRaw),
  };
};

export const setForumThreadAuthorVisibility = (visibility) => {
  safeSet(STORAGE_KEYS.FORUM_THREAD_VISIBILITY, normalizeVisibility(visibility));
};

export const setForumCommentAuthorVisibility = (visibility) => {
  safeSet(STORAGE_KEYS.FORUM_COMMENT_VISIBILITY, normalizeVisibility(visibility));
};
