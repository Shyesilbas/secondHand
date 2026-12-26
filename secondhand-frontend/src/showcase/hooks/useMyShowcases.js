import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { showcaseService } from '../services/showcaseService.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { MINUTE_MS } from '../../common/constants/time.js';

export const useMyShowcases = (userId, options = {}) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const enabled = options.enabled ?? true;

  const {
    data: showcases = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: QUERY_KEYS.showcases.mine(userId),
    queryFn: showcaseService.getUserShowcases,
    enabled: Boolean(userId) && enabled,
    staleTime: MINUTE_MS,
    gcTime: 10 * MINUTE_MS,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.showcases.all });
  };

  const extendMutation = useMutation({
    mutationFn: ({ showcaseId, request }) => showcaseService.extendShowcase(showcaseId, request),
    onSuccess: refresh,
  });

  const cancelMutation = useMutation({
    mutationFn: (showcaseId) => showcaseService.cancelShowcase(showcaseId),
    onSuccess: refresh,
  });

  return {
    showcases,
    isLoading,
    error: error ? getErrorMessage(error, 'Vitrinler yüklenemedi.') : null,
    extendShowcase: (showcaseId, request) => extendMutation.mutateAsync({ showcaseId, request }),
    cancelShowcase: (showcaseId) => cancelMutation.mutateAsync(showcaseId),
    isMutating: extendMutation.isPending || cancelMutation.isPending,
    extendError: extendMutation.error ? getErrorMessage(extendMutation.error, 'Vitrin uzatılamadı.') : null,
    cancelError: cancelMutation.error
      ? getErrorMessage(cancelMutation.error, t('showcase_cancel_failed', 'Vitrin iptal edilemedi.'))
      : null,
    refresh,
  };
};
