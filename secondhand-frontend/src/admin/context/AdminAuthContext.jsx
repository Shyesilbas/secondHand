import { createContext, useCallback, useContext, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../services/adminApi.js';
import { ADMIN_QUERY_KEYS } from '../constants/adminQueryKeys.js';
import { ADMIN_LIVE_REFRESH_MS } from '../hooks/useAdminQueries.js';
import { MINUTE_MS } from '../../common/constants/time.js';

const AdminAuthContext = createContext(null);

export const AdminAuthProvider = ({ children }) => {
  const queryClient = useQueryClient();

  const {
    data: admin,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ADMIN_QUERY_KEYS.me,
    queryFn: async () => {
      try {
        return await adminApi.getMe();
      } catch {
        return null;
      }
    },
    retry: false,
    staleTime: MINUTE_MS,
    // The own counters (routed, in progress) on the dashboard and the task strip follow new routing.
    refetchInterval: ADMIN_LIVE_REFRESH_MS,
  });

  const login = useCallback(
    async ({ identifier, password }) => {
      const profile = await adminApi.login({ identifier, password });
      queryClient.setQueryData(ADMIN_QUERY_KEYS.me, profile);
      return profile;
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await adminApi.logout();
    } finally {
      queryClient.setQueryData(ADMIN_QUERY_KEYS.me, null);
      queryClient.removeQueries({ queryKey: ADMIN_QUERY_KEYS.root });
    }
  }, [queryClient]);

  const value = useMemo(
    () => ({
      admin: admin ?? null,
      isAuthenticated: Boolean(admin?.id),
      isLoading,
      login,
      logout,
      refetchAdmin: refetch,
    }),
    [admin, isLoading, login, logout, refetch],
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAdminAuth = () => {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  }
  return ctx;
};
