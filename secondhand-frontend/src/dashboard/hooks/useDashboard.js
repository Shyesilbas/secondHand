import { useQuery } from '@tanstack/react-query';
import { dashboardService } from '../services/dashboardService.js';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { MINUTE_MS } from '../../common/constants/time.js';

const toKeyDate = (d) => {
    if (!d) return null;
    if (d instanceof Date) return d.toISOString().slice(0, 10);
    return String(d).slice(0, 10);
};

export const useSellerDashboard = (startDate, endDate, options = {}) => {
    const { user, isAuthenticated } = useAuthState();
    return useQuery({
        queryKey: QUERY_KEYS.dashboard.seller(user?.id, toKeyDate(startDate), toKeyDate(endDate)),
        queryFn: () => dashboardService.getSellerDashboard(startDate, endDate),
        enabled: options.enabled !== false && !!(isAuthenticated && user?.id),
        staleTime: 5 * MINUTE_MS,
        gcTime: 10 * MINUTE_MS,
        retry: 2,
        retryDelay: attemptIndex => Math.min(1000 * 2 ** attemptIndex, 30000),
    });
};

export const useBuyerDashboard = (startDate, endDate, options = {}) => {
    const { user, isAuthenticated } = useAuthState();
    return useQuery({
        queryKey: QUERY_KEYS.dashboard.buyer(user?.id, toKeyDate(startDate), toKeyDate(endDate)),
        queryFn: () => dashboardService.getBuyerDashboard(startDate, endDate),
        enabled: options.enabled !== false && !!(isAuthenticated && user?.id),
        staleTime: 5 * MINUTE_MS,
        gcTime: 10 * MINUTE_MS,
        retry: 2,
        retryDelay: attemptIndex => Math.min(1000 * 2 ** attemptIndex, 30000),
    });
};

