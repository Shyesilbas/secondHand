import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cartService } from '../services/cartService.js';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { cacheService } from '../../common/services/cacheService.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { MINUTE_MS } from '../../common/constants/time.js';
import { STORAGE_KEYS } from '../../common/constants/storageKeys.js';

export const useCart = (options = {}) => {
  const { t } = useTranslation();
  const { user } = useAuthState();
  const queryClient = useQueryClient();
  const { showSuccess, showError } = useNotification();

  const isEnabled = options.enabled ?? true;
  const loadCartItems = options.loadCartItems ?? isEnabled;

  const syncCartCount = (nextCount) => {
    const safeCount = Math.max(0, Number(nextCount) || 0);
    const nextRaw = safeCount.toString();
    if (cacheService.get(STORAGE_KEYS.CART_COUNT) === nextRaw) return;
    cacheService.set(STORAGE_KEYS.CART_COUNT, nextRaw);
    window.dispatchEvent(new CustomEvent('cartCountChanged', { detail: safeCount }));
  };

  const {
    data: cartItems = [],
    isLoading: isLoadingItems,
    error: itemsError,
    refetch: refetchItems,
  } = useQuery({
    queryKey: QUERY_KEYS.cart.items(user?.id),
    queryFn: () => cartService.getCartItems(),
    select: (res) => {
      if (Array.isArray(res)) return res;
      if (Array.isArray(res?.content)) return res.content;
      return [];
    },
    enabled: !!user && loadCartItems,
    staleTime: 10 * MINUTE_MS,
    gcTime: 30 * MINUTE_MS,
  });

  const cartCount = Array.isArray(cartItems) ? cartItems.reduce((total, item) => total + (item.quantity || 1), 0) : 0;

  useEffect(() => {
    if (loadCartItems && !isLoadingItems) {
      const handler = setTimeout(() => {
        syncCartCount(cartCount);
      }, 200);
      return () => clearTimeout(handler);
    }
  }, [cartCount, cartItems, isLoadingItems, loadCartItems]);

  const invalidateCart = () => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.cart.itemLists });
  };

  const getStoredCartCount = () => {
    const raw = Number(cacheService.get(STORAGE_KEYS.CART_COUNT));
    return Number.isFinite(raw) && raw >= 0 ? raw : 0;
  };

  const isInCart = (listingId) => {
    if (!listingId) return false;
    return (
      Array.isArray(cartItems) &&
      cartItems.some((item) => String(item?.listing?.id || item?.listingId) === String(listingId))
    );
  };

  const addToCartMutation = useMutation({
    mutationFn: ({ listingId, quantity, notes }) => cartService.addToCart(listingId, quantity, notes),
    onSuccess: (_data, variables) => {
      invalidateCart();
      const qty = Number(variables?.quantity) || 1;
      syncCartCount(getStoredCartCount() + qty);
      showSuccess(null, t('cart_added_success', 'Ürün sepete eklendi.'), { toast: true });
    },
    onError: (err) => {
      showError(null, getErrorMessage(err, t('cart_add_failed', 'Ürün sepete eklenemedi.')), { toast: true });
    },
  });

  const removeFromCartMutation = useMutation({
    mutationFn: (listingId) => cartService.removeFromCart(listingId),
    onSuccess: (_data, listingId) => {
      invalidateCart();
      const currentItems = queryClient.getQueryData(QUERY_KEYS.cart.items(user?.id));
      const normalizedItems = Array.isArray(currentItems)
        ? currentItems
        : Array.isArray(currentItems?.content)
          ? currentItems.content
          : [];
      const removedItem = normalizedItems.find((item) => String(item?.listing?.id) === String(listingId));
      const removedQty = Number(removedItem?.quantity) || 1;
      syncCartCount(getStoredCartCount() - removedQty);
    },
    onError: (err) => {
      showError(null, getErrorMessage(err, t('cart_remove_failed', 'Ürün sepetten kaldırılamadı.')), { toast: true });
    },
  });

  const updateCartItemMutation = useMutation({
    mutationFn: ({ listingId, quantity, notes }) => cartService.updateCartItem(listingId, quantity, notes),
    onSuccess: (_data, variables) => {
      invalidateCart();
      const currentItems = queryClient.getQueryData(QUERY_KEYS.cart.items(user?.id));
      const normalizedItems = Array.isArray(currentItems)
        ? currentItems
        : Array.isArray(currentItems?.content)
          ? currentItems.content
          : [];
      const targetItem = normalizedItems.find((item) => String(item?.listing?.id) === String(variables?.listingId));
      const previousQty = Number(targetItem?.quantity) || 0;
      const nextQty = Number(variables?.quantity) || 0;
      syncCartCount(getStoredCartCount() - previousQty + nextQty);
    },
    onError: (err) => {
      showError(null, getErrorMessage(err, t('cart_update_failed', 'Sepet güncellenemedi.')), { toast: true });
    },
  });

  const clearCartMutation = useMutation({
    mutationFn: () => cartService.clearCart(),
    onSuccess: () => {
      invalidateCart();
      syncCartCount(0);
    },
    onError: (err) => {
      showError(null, getErrorMessage(err, t('cart_clear_failed', 'Sepet temizlenemedi.')), { toast: true });
    },
  });

  const resetCartState = () => {
    queryClient.setQueriesData({ queryKey: QUERY_KEYS.cart.itemLists }, []);
    invalidateCart();
    syncCartCount(0);
  };

  return {
    cartItems,
    cartCount,
    isLoading: isLoadingItems,
    error: itemsError,
    addToCart: (listingId, quantity = 1, notes = '') => addToCartMutation.mutate({ listingId, quantity, notes }),
    updateCartItem: (listingId, quantity, notes = '') => updateCartItemMutation.mutate({ listingId, quantity, notes }),
    removeFromCart: (listingId) => removeFromCartMutation.mutate(listingId),
    clearCart: () => clearCartMutation.mutate(),
    resetCartState,
    refetchItems,
    isInCart,
    isAdding: addToCartMutation.isPending,
    isAddingToCart: addToCartMutation.isPending,
    isUpdating: updateCartItemMutation.isPending,
    isUpdatingCart: updateCartItemMutation.isPending,
    isRemoving: removeFromCartMutation.isPending,
    isRemovingFromCart: removeFromCartMutation.isPending,
    isClearing: clearCartMutation.isPending,
    isClearingCart: clearCartMutation.isPending,
  };
};
