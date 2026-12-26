import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { userBadgesService } from '../../user/services/userBadgesService.js';

import { cacheService } from '../services/cacheService.js';
import { QUERY_KEYS } from '../constants/queryKeys.js';
import { MINUTE_MS } from '../constants/time.js';
import { STORAGE_KEYS } from '../constants/storageKeys.js';

const getStoredCartCount = () => {
  const raw = Number(cacheService.get(STORAGE_KEYS.CART_COUNT));
  return Number.isFinite(raw) && raw >= 0 ? raw : 0;
};

export const useBadgeCounts = ({ enabled = true, userId } = {}) => {
  const [cartCount, setCartCount] = useState(getStoredCartCount);

  useEffect(() => {
    const onCartCountChanged = (event) => {
      const nextCount = Number(event?.detail);
      if (Number.isFinite(nextCount) && nextCount >= 0) {
        setCartCount(nextCount);
        return;
      }
      setCartCount(getStoredCartCount());
    };

    window.addEventListener('cartCountChanged', onCartCountChanged);
    return () => window.removeEventListener('cartCountChanged', onCartCountChanged);
  }, []);

  const query = useQuery({
    queryKey: QUERY_KEYS.badgeCounts(userId),
    enabled: !!enabled && !!userId,
    queryFn: async () => {
      const badges = await userBadgesService.getBadges();

      const emailCount = Number(badges.emailUnreadCount) || 0;
      const chatCount = Number(badges.chatUnreadCount) || 0;
      const orderCount = Number(badges.pendingOrderCount) || 0;
      const notificationCount = Number(badges.notificationCount) || 0;

      return { emailCount, chatCount, orderCount, notificationCount };
    },
    staleTime: 2 * MINUTE_MS, // 2 min - reduce refetches
    gcTime: 10 * MINUTE_MS,
    retry: 1,
    retryDelay: 1000,
  });

  const data = query.data || { emailCount: 0, chatCount: 0, orderCount: 0, notificationCount: 0 };

  return {
    emailCount: data.emailCount ?? 0,
    chatCount: data.chatCount ?? 0,
    cartCount,
    orderCount: data.orderCount ?? 0,
    notificationCount: data.notificationCount ?? 0,
    isLoading: query.isLoading,
    error: query.error || null,
  };
};
