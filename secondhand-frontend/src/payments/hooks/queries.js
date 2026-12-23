import { useQuery } from '@tanstack/react-query';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { paymentService } from '../services/paymentService.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { SECOND_MS, MINUTE_MS } from '../../common/constants/time.js';

export const usePaymentsQuery = ({ userId, currentPage, pageSize, filters }) => {
    return useQuery({
        queryKey: QUERY_KEYS.payments.list(userId, currentPage, pageSize, filters),
        queryFn: async () => {
            const paymentsData = await paymentService.getMyPayments(currentPage, pageSize, filters);
            const payments = paymentsData.content || [];

            return {
                payments,
                pagination: {
                    totalElements: paymentsData.totalElements || 0,
                    totalPages: paymentsData.totalPages || 0,
                    number: paymentsData.number || currentPage,
                    size: paymentsData.size || pageSize,
                },
            };
        },
        enabled: !!userId,
        staleTime: 30 * SECOND_MS,
        gcTime: 10 * MINUTE_MS,
    });
};

export const usePaymentStatisticsQuery = (providerName, options = {}) => {
    const { enabled = true } = options;
    const { user, isAuthenticated } = useAuthState();

    return useQuery({
        queryKey: QUERY_KEYS.payments.statistics(user?.id, providerName),
        queryFn: () => paymentService.getStatistics(providerName),
        enabled: enabled && !!(isAuthenticated && user?.id),
        staleTime: 30 * SECOND_MS,
        gcTime: 10 * MINUTE_MS,
        retry: 1,
    });
};

/** Listing fee and eWallet coverage, both decided by the backend (`GET /v1/listings/fee-quote`). */
export const useListingFeeQuoteQuery = (options = {}) => {
    const { enabled = true } = options;
    const { user, isAuthenticated } = useAuthState();

    return useQuery({
        queryKey: QUERY_KEYS.payments.listingFeeQuote(user?.id),
        queryFn: () => paymentService.getListingFeeQuote(),
        enabled: enabled && !!(isAuthenticated && user?.id),
        staleTime: 15 * SECOND_MS,
        refetchOnWindowFocus: true,
    });
};
