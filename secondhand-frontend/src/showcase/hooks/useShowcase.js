import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { showcaseService } from '../services/showcaseService.js';
import { useShowcaseQueries } from './queries.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';

export const useShowcase = () => {
    const { t } = useTranslation();
    const [error, setError] = useState(null);
    const queryClient = useQueryClient();

    const {
        showcases,
        loading,
        error: queryError,
        refetch: fetchShowcases
    } = useShowcaseQueries({ page: 0, size: 12 });

    const createShowcaseMutation = useMutation({
        mutationFn: ({ listingId, days, paymentType }) =>
            showcaseService.createShowcase(listingId, days, paymentType),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.showcases.all });
        },
        onError: (err) => setError(getErrorMessage(err, t('showcase_action_failed', 'Vitrin işlemi tamamlanamadı.')))
    });

    const extendShowcaseMutation = useMutation({
        mutationFn: ({ showcaseId, request }) =>
            showcaseService.extendShowcase(showcaseId, request),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.showcases.all });
        },
        onError: (err) => setError(getErrorMessage(err, t('showcase_action_failed', 'Vitrin işlemi tamamlanamadı.')))
    });

    const cancelShowcaseMutation = useMutation({
        mutationFn: (showcaseId) => showcaseService.cancelShowcase(showcaseId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.showcases.all });
        },
        onError: (err) => setError(getErrorMessage(err, t('showcase_action_failed', 'Vitrin işlemi tamamlanamadı.')))
    });

    const createShowcase = (listingId, days, paymentType) =>
        createShowcaseMutation.mutateAsync({ listingId, days, paymentType });

    const extendShowcase = (showcaseId, request) =>
        extendShowcaseMutation.mutateAsync({ showcaseId, request });

    const cancelShowcase = (showcaseId) =>
        cancelShowcaseMutation.mutateAsync(showcaseId);

    return {
        showcases,
        loading: loading || createShowcaseMutation.isPending ||
            extendShowcaseMutation.isPending || cancelShowcaseMutation.isPending,
        error: error || queryError,
        fetchShowcases,
        createShowcase,
        extendShowcase,
        cancelShowcase
    };
};
