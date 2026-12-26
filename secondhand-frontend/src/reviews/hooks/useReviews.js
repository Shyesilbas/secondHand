import { useState, useCallback, useMemo, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { reviewService } from '../services/reviewService.js';
import { REVIEW_DEFAULTS } from '../reviewConstants.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';

const nextPageParamFromSpring = (lastPage) => {
  if (!lastPage) return undefined;
  const number = lastPage.number ?? 0;
  const totalPages = lastPage.totalPages ?? 0;
  if (totalPages === 0 || number >= totalPages - 1) return undefined;
  return number + 1;
};

export const useReviews = (userId, options = {}) => {
  const { t } = useTranslation();
  const enabled = options.enabled ?? true;
  const initialSize = options.size ?? REVIEW_DEFAULTS.RECEIVED_SIZE;
  const [currentSize, setCurrentSize] = useState(initialSize);

  const { data, isLoading, isFetchingNextPage, error, refetch, fetchNextPage, hasNextPage } = useInfiniteQuery({
    queryKey: QUERY_KEYS.reviews.received(userId, currentSize),
    queryFn: ({ pageParam }) => reviewService.getReviewsReceivedByUser(userId, pageParam, currentSize),
    initialPageParam: REVIEW_DEFAULTS.RECEIVED_PAGE,
    getNextPageParam: (lastPage) => nextPageParamFromSpring(lastPage),
    enabled: !!(userId && enabled),
    staleTime: REVIEW_DEFAULTS.STALE_TIME_MS,
    gcTime: REVIEW_DEFAULTS.GC_TIME_MS,
  });

  const reviews = useMemo(() => data?.pages?.flatMap((p) => p?.content ?? []) ?? [], [data?.pages]);

  const lastPage = data?.pages?.length ? data.pages[data.pages.length - 1] : null;
  const pagination = {
    number: lastPage?.number ?? REVIEW_DEFAULTS.RECEIVED_PAGE,
    size: lastPage?.size ?? currentSize,
    totalPages: lastPage?.totalPages ?? 0,
    totalElements: lastPage?.totalElements ?? 0,
    first: lastPage?.first ?? true,
    last: lastPage?.last ?? true,
  };

  const loadMore = useCallback(() => {
    if (hasNextPage) fetchNextPage();
  }, [fetchNextPage, hasNextPage]);

  const handlePageSizeChange = useCallback((size) => {
    setCurrentSize(size);
  }, []);

  return {
    reviews,
    loading: isLoading || isFetchingNextPage,
    error: error ? getErrorMessage(error, t('reviews_load_failed', 'Değerlendirmeler yüklenemedi')) : null,
    pagination,
    refetch,
    hasMore: Boolean(hasNextPage),
    loadMore,
    handlePageSizeChange,
  };
};

/** Profil / liste sayfası için Spring sayfalı cevap (Previous–Next doğru çalışır). */
export const usePagedUserReceivedReviews = (userId, options = {}) => {
  const { t } = useTranslation();
  const enabled = options.enabled ?? true;
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(options.size ?? REVIEW_DEFAULTS.RECEIVED_SIZE);

  useEffect(() => {
    setPage(0);
  }, [userId]);

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: QUERY_KEYS.reviews.receivedPaged(userId, page, size),
    queryFn: () => reviewService.getReviewsReceivedByUser(userId, page, size),
    enabled: !!(userId && enabled),
    staleTime: REVIEW_DEFAULTS.STALE_TIME_MS,
    gcTime: REVIEW_DEFAULTS.GC_TIME_MS,
    placeholderData: (previousData) => previousData,
  });

  const loadPage = useCallback((nextPage) => {
    setPage(Math.max(0, nextPage));
  }, []);

  const handlePageSizeChange = useCallback((newSize) => {
    setSize(newSize);
    setPage(0);
  }, []);

  return {
    reviews: data?.content ?? [],
    loading: isLoading,
    isFetching,
    error: error ? getErrorMessage(error, t('reviews_load_failed', 'Değerlendirmeler yüklenemedi')) : null,
    pagination: {
      number: data?.number ?? page,
      size: data?.size ?? size,
      totalPages: data?.totalPages ?? 0,
      totalElements: data?.totalElements ?? 0,
    },
    loadPage,
    handlePageSizeChange,
    refetch,
  };
};

export const useReviewsByUser = (userId, options = {}) => {
  const { t } = useTranslation();
  const enabled = options.enabled ?? true;
  const pageSize = options.size ?? REVIEW_DEFAULTS.WRITTEN_SIZE;

  const { data, isLoading, isFetchingNextPage, error, refetch, fetchNextPage, hasNextPage } = useInfiniteQuery({
    queryKey: QUERY_KEYS.reviews.written(userId, pageSize),
    queryFn: ({ pageParam }) => reviewService.getReviewsByUser(userId, pageParam, pageSize),
    initialPageParam: REVIEW_DEFAULTS.WRITTEN_PAGE,
    getNextPageParam: (lastPage) => nextPageParamFromSpring(lastPage),
    enabled: !!(userId && enabled),
    staleTime: REVIEW_DEFAULTS.STALE_TIME_MS,
    gcTime: REVIEW_DEFAULTS.GC_TIME_MS,
  });

  const reviews = useMemo(() => data?.pages?.flatMap((p) => p?.content ?? []) ?? [], [data?.pages]);

  const loadMore = useCallback(() => {
    if (hasNextPage) fetchNextPage();
  }, [fetchNextPage, hasNextPage]);

  return {
    reviews,
    loading: isLoading || isFetchingNextPage,
    error: error ? getErrorMessage(error, t('reviews_load_failed', 'Değerlendirmeler yüklenemedi')) : null,
    refresh: refetch,
    refetch,
    hasMore: Boolean(hasNextPage),
    loadMore,
  };
};

export const useUserReviewStats = (userId, options = {}) => {
  const { t } = useTranslation();
  const enabled = options.enabled ?? true;

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: QUERY_KEYS.reviews.stats(userId),
    queryFn: () => reviewService.getUserReviewStats(userId),
    enabled: !!(userId && enabled),
    staleTime: REVIEW_DEFAULTS.STALE_TIME_MS,
    gcTime: REVIEW_DEFAULTS.GC_TIME_MS,
  });

  return {
    stats: data ?? null,
    loading: isLoading,
    error: error ? getErrorMessage(error, t('reviews_load_failed', 'Değerlendirmeler yüklenemedi')) : null,
    refresh: refetch,
  };
};
