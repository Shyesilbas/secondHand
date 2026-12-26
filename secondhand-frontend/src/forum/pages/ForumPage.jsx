import PageContainer from '@/common/components/layout/PageContainer';
import { useTranslation } from 'react-i18next';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, MessageCircle, Plus, Settings2 } from 'lucide-react';
import { useForum } from '../hooks/useForum.js';
import { ThreadCard, ThreadCardSkeleton } from '../components/ThreadCard.jsx';
import { ThreadDetail, ThreadDetailSkeleton } from '../components/ThreadDetail.jsx';
import { ThreadComposerModal } from '../components/ThreadComposerModal.jsx';
import { ForumVisibilitySettingsModal } from '../components/ForumVisibilitySettingsModal.jsx';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { useLoginPrompt } from '../../auth/hooks/useLoginPrompt.js';
import { Button, EmptyState, ErrorState, PageHeader } from '../../common/components/ui/index.js';
import { FilterPills, SearchPill, SelectPill } from '../../common/components/ui/PillControls.jsx';
import {
  FORUM_CATEGORIES,
  FORUM_CATEGORY_OPTIONS,
  FORUM_LIKED_FILTER,
  FORUM_REACTIONS,
  FORUM_SORT_OPTIONS,
} from '../forumConstants.js';

const WIDE_SCREEN = '(min-width: 1024px)';

const ForumPage = () => {
  const { t } = useTranslation();
  const forum = useForum();
  const { isAuthenticated, user } = useAuthState();
  const promptLogin = useLoginPrompt();
  const [composerOpen, setComposerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [likedOnly, setLikedOnly] = useState(false);
  const { threads, getEffectiveThreadReaction, selectedThreadId, selectThread } = forum;
  const showLiked = isAuthenticated && likedOnly;

  const visibleThreads = useMemo(
    () => (showLiked ? threads.filter((item) => getEffectiveThreadReaction(item) === FORUM_REACTIONS.LIKE) : threads),
    [getEffectiveThreadReaction, threads, showLiked],
  );

  // A wide screen shows list and thread side by side, so the first thread opens by itself.
  useEffect(() => {
    if (!window.matchMedia(WIDE_SCREEN).matches || visibleThreads.length === 0) return;
    if (!visibleThreads.some((item) => item.id === selectedThreadId)) selectThread(visibleThreads[0].id);
  }, [visibleThreads, selectedThreadId, selectThread]);

  // After a click the page moves to the start of the thread, wherever the list was scrolled to.
  const detailRef = useRef(null);
  const openedByUser = useRef(false);
  useEffect(() => {
    if (selectedThreadId && openedByUser.current) detailRef.current?.scrollIntoView({ block: 'start' });
    openedByUser.current = false;
  }, [selectedThreadId]);
  const openThread = (threadId) => {
    openedByUser.current = true;
    selectThread(threadId);
  };

  const filters = [
    ...FORUM_CATEGORY_OPTIONS.map((c) => ({ key: c.id, label: t(c.labelKey, c.label) })),
    ...(isAuthenticated ? [{ key: FORUM_LIKED_FILTER, label: t('forum_liked_threads', 'Beğendiklerin') }] : []),
  ];
  const changeFilter = (key) => {
    const liked = key === FORUM_LIKED_FILTER;
    setLikedOnly(liked);
    forum.setCategory(liked ? FORUM_CATEGORIES.ALL : key);
  };

  const loadMore = forum.threadsHasMore && (
    <Button
      variant="secondary"
      size="lg"
      className="mt-4 w-full"
      onClick={() => forum.loadMoreThreads()}
      disabled={forum.threadsLoading}
    >
      {forum.threadsLoading ? t('loading', 'Yükleniyor') : t('load_more', 'Daha fazla yükle')}
    </Button>
  );

  return (
    <PageContainer className="py-8 sm:py-10">
      {/* On a small screen the open thread takes the whole page. */}
      <div className={selectedThreadId ? 'hidden lg:block' : ''}>
        <PageHeader
          title={t('community_forum', 'Topluluk')}
          subtitle={t(
            'share_ideas_report_issues_and_discuss_wi',
            'Önerini yaz, yaşadığın sorunu bildir, diğer üyelerle konuş.',
          )}
          actions={
            <>
              {isAuthenticated && (
                <Button
                  variant="ghost"
                  size="lg"
                  className="w-11 !px-0"
                  onClick={() => setSettingsOpen(true)}
                  aria-label={t('forum_settings', 'Forum ayarları')}
                >
                  <Settings2 className="h-5 w-5" strokeWidth={1.5} aria-hidden />
                </Button>
              )}
              <Button size="lg" onClick={() => (isAuthenticated ? setComposerOpen(true) : promptLogin())}>
                <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                {t('new_thread', 'Yeni Konu')}
              </Button>
            </>
          }
        />

        <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <FilterPills
            items={filters}
            activeKey={showLiked ? FORUM_LIKED_FILTER : forum.category}
            onChange={changeFilter}
            label={t('forum_category_label', 'Kategori')}
          />
          <div className="flex items-center gap-2">
            <SearchPill
              value={forum.search}
              onChange={forum.setSearch}
              placeholder={t('search_threads', 'Konularda ara...')}
              className="flex-1 lg:w-64 lg:flex-none"
            />
            <SelectPill label={t('forum_sort_label', 'Sıralama')} value={forum.sort} onChange={forum.setSort}>
              {FORUM_SORT_OPTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {t(s.labelKey, s.label)}
                </option>
              ))}
            </SelectPill>
          </div>
        </div>
      </div>

      <div className="lg:mt-8 lg:flex lg:items-start lg:gap-14">
        <div
          className={`mt-4 lg:sticky lg:top-24 lg:mt-0 lg:max-h-[calc(100dvh-7rem)] lg:w-96 lg:shrink-0 lg:overflow-y-auto lg:overscroll-contain ${selectedThreadId ? 'hidden lg:block' : ''}`}
        >
          {forum.threadsError ? (
            <ErrorState
              size="compact"
              title={t('forum_load_threads_failed', 'Konular yüklenemedi')}
              description={forum.threadsError}
              onRetry={forum.refetchThreads}
            />
          ) : forum.threadsLoading && threads.length === 0 ? (
            <div className="divide-y divide-border-light" aria-busy="true">
              <ThreadCardSkeleton />
              <ThreadCardSkeleton />
              <ThreadCardSkeleton />
              <ThreadCardSkeleton />
            </div>
          ) : visibleThreads.length === 0 ? (
            <>
              <EmptyState
                icon={MessageCircle}
                size="compact"
                title={
                  showLiked
                    ? t('forum_no_liked_threads', 'Beğendiğin konu yok')
                    : t('forum_no_threads', 'Konu bulunamadı')
                }
                description={
                  showLiked
                    ? t('forum_no_liked_threads_desc', 'Beğendiğin konular burada listelenir.')
                    : t('forum_no_threads_desc', 'Başka bir arama dene ya da ilk konuyu sen aç.')
                }
              />
              {showLiked && loadMore}
            </>
          ) : (
            <>
              <ul className="divide-y divide-border-light">
                {visibleThreads.map((item) => (
                  <ThreadCard
                    key={item.id}
                    thread={item}
                    isSelected={selectedThreadId === item.id}
                    onSelect={openThread}
                    reaction={getEffectiveThreadReaction(item)}
                  />
                ))}
              </ul>
              {loadMore}
            </>
          )}
        </div>

        {selectedThreadId && (
          <div ref={detailRef} className="min-w-0 flex-1 scroll-mt-28 lg:max-w-3xl">
            <Button variant="ghost" className="-ml-3 mb-4 !px-3 lg:hidden" onClick={() => selectThread(null)}>
              <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              {t('forum_back_to_threads', 'Tüm konular')}
            </Button>
            {forum.selectedThread ? (
              <ThreadDetail key={selectedThreadId} forum={forum} currentUserId={user?.id ?? null} />
            ) : forum.threadLoading ? (
              <ThreadDetailSkeleton />
            ) : (
              <ErrorState size="compact" title={t('forum_load_thread_failed', 'Konu yüklenemedi')} />
            )}
          </div>
        )}
      </div>

      <ThreadComposerModal
        isOpen={composerOpen}
        onClose={() => setComposerOpen(false)}
        category={forum.category}
        onSubmit={forum.publishThread}
      />
      <ForumVisibilitySettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </PageContainer>
  );
};

export default ForumPage;
