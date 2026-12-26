import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { aiChatService } from '../services/aiChatService.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';

/** What Aura remembers about the signed-in user. */
export const useAuraMemory = (options = {}) =>
  useQuery({
    queryKey: QUERY_KEYS.ai.memory,
    queryFn: aiChatService.getMemory,
    select: (res) => res?.data ?? null,
    ...options,
  });

export const useUpdateAuraMemory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: aiChatService.updateMemory,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ai.memory }),
  });
};
