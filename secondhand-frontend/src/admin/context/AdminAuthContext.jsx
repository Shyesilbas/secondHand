import { createContext, useCallback, useContext, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../services/adminApi.js';
import { ADMIN_LIVE_REFRESH_MS } from '../hooks/useAdminQueries.js';

const ADMIN_ME_QUERY_KEY = ['admin', 'auth', 'me'];

const AdminAuthContext = createContext(null);

export const AdminAuthProvider = ({ children }) => {
  const queryClient = useQueryClient();

  const {
    data: admin,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ADMIN_ME_QUERY_KEY,
    queryFn: async () => {
      try {
        return await adminApi.getMe();
      } catch {
        return null;
      }
    },
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    // The own counters (routed, in progress) on the dashboard and the task strip follow new routing.
    refetchInterval: ADMIN_LIVE_REFRESH_MS,
  });

  const login = useCallback(
    async ({ identifier, password }) => {
      const profile = await adminApi.login({ identifier, password });
      queryClient.setQueryData(ADMIN_ME_QUERY_KEY, profile);
      return profile;
    },
    [queryClient]
  );

  const logout = useCallback(async () => {
    try {
      await adminApi.logout();
    } finally {
      queryClient.setQueryData(ADMIN_ME_QUERY_KEY, null);
      queryClient.removeQueries({ queryKey: ['admin'] });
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
    [admin, isLoading, login, logout, refetch]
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
