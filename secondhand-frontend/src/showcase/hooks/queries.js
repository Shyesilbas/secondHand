import { useTranslation } from 'react-i18next';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { showcaseService } from '../services/showcaseService.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { MINUTE_MS } from '../../common/constants/time.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';

export const useShowcaseQueries = (options = {}) => {
    const { t } = useTranslation();
    const { enabled = true, page = 0, size = 12 } = options;

    const {
        data: showcasePage,
        isLoading: loading,
        error,
        refetch,
    } = useQuery({
        queryKey: QUERY_KEYS.showcases.active(page, size),
        queryFn: () => showcaseService.getActiveShowcases({ page, size }),
        enabled,
        staleTime: 5 * MINUTE_MS,
        gcTime: 10 * MINUTE_MS,
        retry: 1,
        retryDelay: 1000,
    });

    const showcases = Array.isArray(showcasePage?.content) ? showcasePage.content : [];

    const isInShowcase = (listingId) => {
        if (!Array.isArray(showcases)) return false;
        return showcases.some((s) => (s?.listing?.id || s?.listingId) === listingId);
    };

    return {
        showcases,
        showcasePage,
        loading,
        error: error ? getErrorMessage(error, t('showcases_load_failed', 'Vitrinler yüklenemedi.')) : null,
        refetch,
        isInShowcase,
    };
};


/** Backend-priced showcase quotes (cost, tax, balance check) for the given durations. */
export const useShowcaseQuotes = (daysOptions, { enabled = true } = {}) => {
    const sorted = [...new Set(daysOptions)].sort((a, b) => a - b);
    return useQuery({
        queryKey: QUERY_KEYS.showcases.quotes(sorted),
        queryFn: () => showcaseService.getQuotes(sorted),
        enabled: enabled && sorted.length > 0,
        staleTime: 0,
        placeholderData: keepPreviousData,
    });
};
