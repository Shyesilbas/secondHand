import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { membershipService } from '../services/membershipService';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { QUERY_KEYS } from '../constants/queryKeys.js';
import { MINUTE_MS } from '../constants/time.js';

// Shown only until /memberships/status answers; the backend configuration decides the real limits.
const PLAN_LIMITS = Object.freeze({
  FREE: { showcaseSlots: 1, dailyAura: 2, shippingDays: 3 },
  PREMIUM: { showcaseSlots: 4, dailyAura: 8, shippingDays: 1 },
});

export const usePlan = (options = {}) => {
  const queryClient = useQueryClient();
  const { user } = useAuthState();
  const enabled = options.enabled ?? true;

  const { data, isLoading, refetch } = useQuery({
    queryKey: QUERY_KEYS.membership.status(user?.id),
    queryFn: membershipService.getStatus,
    enabled: Boolean(user?.id) && enabled,
    placeholderData: user?.plan
      ? {
          plan: user.plan,
          planExpiry: user.planExpiry,
          isPremium: user.plan === 'PREMIUM',
        }
      : undefined,
    staleTime: 5 * MINUTE_MS,
  });

  const cancelMutation = useMutation({
    mutationFn: membershipService.cancelSubscription,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.membership.statuses });
    },
  });

  const toggleAutoRenewMutation = useMutation({
    mutationFn: membershipService.toggleAutoRenew,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.membership.statuses });
    },
  });

  const isPremium = data?.isPremium ?? false;
  const limits = isPremium ? PLAN_LIMITS.PREMIUM : PLAN_LIMITS.FREE;

  return {
    plan: data?.plan ?? 'FREE',
    isPremium,
    expirationDate: data?.expirationDate ?? data?.planExpiry,
    status: data?.status ?? (isPremium ? 'ACTIVE' : 'EXPIRED'),
    dailyAuraUsage: data?.dailyAuraUsage ?? 0,
    dailyAuraLimit: data?.dailyAuraLimit ?? limits.dailyAura,
    maxShowcaseSlots: data?.maxShowcaseSlots ?? limits.showcaseSlots,
    estimatedShippingDays: data?.estimatedShippingDays ?? limits.shippingDays,
    autoRenew: data?.autoRenew ?? false,
    isLoading,
    refetch,
    cancelSubscription: cancelMutation.mutate,
    isCancelling: cancelMutation.isPending,
    toggleAutoRenew: toggleAutoRenewMutation.mutate,
    isTogglingAutoRenew: toggleAutoRenewMutation.isPending,

    /** Both plans side by side, for the upgrade comparison. */
    comparison: {
      free: {
        showcaseSlots: data?.freeMaxShowcaseSlots ?? PLAN_LIMITS.FREE.showcaseSlots,
        dailyAura: data?.freeDailyAuraLimit ?? PLAN_LIMITS.FREE.dailyAura,
        shippingDays: data?.freeEstimatedShippingDays ?? PLAN_LIMITS.FREE.shippingDays,
      },
      premium: {
        showcaseSlots: data?.premiumMaxShowcaseSlots ?? PLAN_LIMITS.PREMIUM.showcaseSlots,
        dailyAura: data?.premiumDailyAuraLimit ?? PLAN_LIMITS.PREMIUM.dailyAura,
        shippingDays: data?.premiumEstimatedShippingDays ?? PLAN_LIMITS.PREMIUM.shippingDays,
      },
    },
  };
};
