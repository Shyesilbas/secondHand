import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supportService } from '../services/supportService.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { SECOND_MS } from '../../common/constants/time.js';

export const useMySupportRequests = (filters, { enabled = true } = {}) =>
  useQuery({
    queryKey: QUERY_KEYS.support.mine(filters),
    queryFn: () => supportService.listMine(filters),
    placeholderData: keepPreviousData,
    staleTime: 30 * SECOND_MS,
    enabled,
  });

export const useCreateSupportRequest = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: supportService.create,
    onSuccess: () => qc.invalidateQueries({ queryKey: QUERY_KEYS.support.all }),
  });
};
