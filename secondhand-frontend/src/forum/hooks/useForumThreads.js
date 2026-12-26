import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { forumService } from '../services/forumService.js';
import { getForumVisibilitySettings } from '../utils/forumVisibilitySettings.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { FORUM_AUTHOR_VISIBILITY, FORUM_DEFAULTS } from '../forumConstants.js';
import { clampReaction, flattenPages, nextPageParam, reactionToRequest } from './forumQueryUtils.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { SECOND_MS } from '../../common/constants/time.js';

/** Thread list with filters, publishing, moderation and optimistic thread reactions. */
export const useForumThreads = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { showError } = useNotification();
  const [category, setCategory] = useState(FORUM_DEFAULTS.CATEGORY);
  const [sort, setSort] = useState(FORUM_DEFAULTS.SORT);
  const [search, setSearch] = useState('');
  const [reactionOverrides, setReactionOverrides] = useState({});
  const pendingKeysRef = useRef(new Set());

  const { data, isLoading, isFetchingNextPage, error, fetchNextPage, hasNextPage, refetch } = useInfiniteQuery({
    queryKey: QUERY_KEYS.forum.threadList(category, sort, search),
    queryFn: ({ pageParam = 0 }) =>
      forumService.listThreads({ category, q: search, sort, page: pageParam, size: FORUM_DEFAULTS.PAGE_SIZE }),
    getNextPageParam: nextPageParam,
    staleTime: 30 * SECOND_MS,
  });
  const threads = useMemo(() => flattenPages(data), [data]);

  const getEffectiveThreadReaction = useCallback(
    (thread) => {
      if (!thread?.id) return null;
      return clampReaction(thread.id in reactionOverrides ? reactionOverrides[thread.id] : thread.viewerReaction);
    },
    [reactionOverrides],
  );

  // Guards against double submits while a request for the same key is in flight.
  const runExclusive = useCallback(async (key, task) => {
    if (pendingKeysRef.current.has(key)) return { ok: false };
    pendingKeysRef.current.add(key);
    try {
      return await task();
    } finally {
      pendingKeysRef.current.delete(key);
    }
  }, []);

  const publishThread = useCallback(
    async ({ category: threadCategory, title, description, authorVisibility }) => {
      try {
        const created = await forumService.publishThread({
          category: String(threadCategory || '').trim(),
          title: String(title || '').trim(),
          description: String(description || '').trim(),
          authorVisibility:
            String(authorVisibility || '').trim() ||
            getForumVisibilitySettings().threadAuthorVisibility ||
            FORUM_AUTHOR_VISIBILITY.ANONYMOUS,
        });
        if (!created?.id) return { ok: false, error: t('forum_msg_publish_thread_failed', 'Konu yayınlanamadı.') };
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.forum.threads });
        return { ok: true, data: created };
      } catch (e) {
        return { ok: false, error: getErrorMessage(e, t('forum_msg_publish_thread_failed', 'Konu yayınlanamadı.')) };
      }
    },
    [queryClient, t],
  );

  const changeThreadStatus = useCallback(
    (threadId, nextStatus) =>
      runExclusive(`thread-status:${threadId}`, async () => {
        try {
          const updated = await forumService.changeThreadStatus(threadId, { status: nextStatus });
          queryClient.invalidateQueries({ queryKey: QUERY_KEYS.forum.all });
          return { ok: true, data: updated };
        } catch (e) {
          showError('Forum', getErrorMessage(e, t('forum_msg_change_status_failed', 'Konu durumu güncellenemedi.')));
          return { ok: false };
        }
      }),
    [queryClient, runExclusive, showError, t],
  );

  const deleteThread = useCallback(
    (threadId) =>
      runExclusive(`thread-delete:${threadId}`, async () => {
        try {
          await forumService.deleteThread(threadId);
          queryClient.invalidateQueries({ queryKey: QUERY_KEYS.forum.threads });
          return { ok: true };
        } catch (e) {
          showError('Forum', getErrorMessage(e, t('forum_msg_delete_thread_failed', 'Konu silinemedi.')));
          return { ok: false };
        }
      }),
    [queryClient, runExclusive, showError, t],
  );

  const reactToThread = useCallback(
    (thread, nextReactionRaw) =>
      runExclusive(`thread:${thread.id}`, async () => {
        const prev = getEffectiveThreadReaction(thread);
        const wanted = clampReaction(nextReactionRaw);
        const next = wanted && wanted === prev ? null : wanted;
        setReactionOverrides((o) => ({ ...o, [thread.id]: next }));
        try {
          await forumService.reactToThread(thread.id, { reaction: reactionToRequest(next) });
          queryClient.invalidateQueries({ queryKey: QUERY_KEYS.forum.all });
        } catch (e) {
          setReactionOverrides((o) => ({ ...o, [thread.id]: prev }));
          showError('Forum', getErrorMessage(e, t('forum_msg_reaction_failed', 'Tepki kaydedilemedi.')));
        }
      }),
    [getEffectiveThreadReaction, queryClient, runExclusive, showError, t],
  );

  return {
    category,
    setCategory,
    sort,
    setSort,
    search,
    setSearch,
    threads,
    threadsLoading: isLoading || isFetchingNextPage,
    threadsError: error ? getErrorMessage(error, t('forum_msg_load_threads_failed', 'Konular yüklenemedi.')) : null,
    threadsHasMore: hasNextPage,
    loadMoreThreads: fetchNextPage,
    refetchThreads: refetch,
    publishThread,
    changeThreadStatus,
    deleteThread,
    reactToThread,
    getEffectiveThreadReaction,
  };
};
