import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supportService } from '../services/supportService.js';
import { SUPPORT_QUERY_KEYS } from '../supportConstants.js';

export const useMySupportRequests = (filters, { enabled = true } = {}) =>
  useQuery({
    queryKey: SUPPORT_QUERY_KEYS.mine(filters),
    queryFn: () => supportService.listMine(filters),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    enabled,
  });

export const useCreateSupportRequest = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: supportService.create,
    onSuccess: () => qc.invalidateQueries({ queryKey: SUPPORT_QUERY_KEYS.all }),
  });
};
