import { useQuery } from '@tanstack/react-query';
import { agreementService } from '../services/agreementService.js';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { MINUTE_MS, HOUR_MS } from '../../common/constants/time.js';

/** Every agreement with its text; also used by the footer to open one document on demand. */
export const agreementsQuery = {
  queryKey: QUERY_KEYS.agreements.list,
  queryFn: agreementService.getAllAgreements,
  staleTime: HOUR_MS,
  gcTime: 2 * HOUR_MS,
  retry: 1,
  retryDelay: 1000,
};

export const useAgreements = (options = {}) => {
  const {
    data: agreements = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    ...agreementsQuery,
    enabled: options.enabled ?? true,
  });

  return {
    agreements,
    isLoading,
    error,
    refetch,
  };
};

export const useUserAgreements = () => {
  const { user, isAuthenticated } = useAuthState();
  const {
    data: userAgreements = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: QUERY_KEYS.agreements.ofUser(user?.id),
    queryFn: agreementService.getUserAgreements,
    enabled: !!(isAuthenticated && user?.id),
    staleTime: 30 * MINUTE_MS,
    gcTime: HOUR_MS,
    retry: 1,
  });

  return {
    userAgreements,
    isLoading,
    error,
    refetch,
  };
};

export const useRequiredAgreements = (group, options = {}) => {
  const enabled = options.enabled ?? true;
  const {
    data: requiredAgreements = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: QUERY_KEYS.agreements.required(group),
    queryFn: () => {
      if (group === 'REGISTER') return agreementService.getRequiredAgreementsForRegister();
      if (group === 'ONLINE_PAYMENT') return agreementService.getRequiredAgreementsForPayment();
      return [];
    },
    enabled: Boolean(group) && enabled,
    staleTime: HOUR_MS,
    gcTime: 2 * HOUR_MS,
    retry: 1,
  });

  return {
    requiredAgreements,
    isLoading,
    error,
    refetch,
  };
};
