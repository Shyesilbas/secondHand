import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { favoriteListService } from '../services/favoriteListService.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { handleError } from '../../common/errorHandler.js';
import { extractSuccessMessage } from '../../common/successHandler.js';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { FAVORITE_LIST_PAGING, FAVORITE_LIST_QUERY } from '../favoriteListConstants.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';

export const useMyFavoriteLists = (page = FAVORITE_LIST_PAGING.PAGE, size = FAVORITE_LIST_PAGING.MY_SIZE) => {
  const { user, isAuthenticated } = useAuthState();
  return useQuery({
    queryKey: QUERY_KEYS.favoriteLists.minePage(user?.id, page, size),
    queryFn: () => favoriteListService.getMyLists(page, size),
    enabled: !!(isAuthenticated && user?.id),
    select: (res) => {
      if (Array.isArray(res)) return res;
      if (Array.isArray(res?.content)) return res.content;
      return [];
    },
    staleTime: FAVORITE_LIST_QUERY.STALE_MY_MS,
  });
};

export const useUserFavoriteLists = (
  userId,
  isOwnProfile = false,
  options = {},
  page = FAVORITE_LIST_PAGING.PAGE,
  size = FAVORITE_LIST_PAGING.USER_SIZE,
) => {
  return useQuery({
    queryKey: QUERY_KEYS.favoriteLists.ofUserPage(userId, isOwnProfile, page, size),
    queryFn: () =>
      isOwnProfile ? favoriteListService.getMyLists(page, size) : favoriteListService.getUserLists(userId, page, size),
    enabled: !!userId && options.enabled !== false,
    select: (res) => {
      if (Array.isArray(res)) return res;
      if (Array.isArray(res?.content)) return res.content;
      return [];
    },
    staleTime: FAVORITE_LIST_QUERY.STALE_USER_MS,
  });
};

export const useFavoriteListById = (listId) => {
  return useQuery({
    queryKey: QUERY_KEYS.favoriteLists.detail(listId),
    queryFn: () => favoriteListService.getListById(listId),
    enabled: !!listId,
    staleTime: FAVORITE_LIST_QUERY.STALE_BY_ID_MS,
  });
};

export const useListsContainingListing = (listingId) => {
  return useQuery({
    queryKey: QUERY_KEYS.favoriteLists.containing(listingId),
    queryFn: async () => {
      try {
        const result = await favoriteListService.getListsContainingListing(listingId);
        return result || { listIds: [] };
      } catch {
        return { listIds: [] };
      }
    },
    enabled: !!listingId,
    staleTime: FAVORITE_LIST_QUERY.STALE_CONTAINING_MS,
  });
};

export const useCreateFavoriteList = () => {
  const queryClient = useQueryClient();
  const { showSuccess, showError } = useNotification();
  const { user } = useAuthState();

  return useMutation({
    mutationFn: (data) => favoriteListService.createList(data),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.favoriteLists.mine(user?.id) });
      const msg = extractSuccessMessage(res);
      if (msg) showSuccess(null, msg);
    },
    onError: (error) => {
      handleError(error, showError);
    },
  });
};

export const useUpdateFavoriteList = () => {
  const queryClient = useQueryClient();
  const { showSuccess, showError } = useNotification();
  const { user } = useAuthState();

  return useMutation({
    mutationFn: ({ listId, data }) => favoriteListService.updateList(listId, data),
    onSuccess: (res, { listId }) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.favoriteLists.mine(user?.id) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.favoriteLists.ofUser(user?.id) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.favoriteLists.detail(listId) });
      const msg = extractSuccessMessage(res);
      if (msg) showSuccess(null, msg);
    },
    onError: (error) => {
      handleError(error, showError);
    },
  });
};

export const useDeleteFavoriteList = () => {
  const queryClient = useQueryClient();
  const { showSuccess, showError } = useNotification();
  const { user } = useAuthState();

  return useMutation({
    mutationFn: (listId) => favoriteListService.deleteList(listId),
    onSuccess: (res, listId) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.favoriteLists.mine(user?.id) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.favoriteLists.ofUser(user?.id) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.favoriteLists.detail(listId) });
      const msg = extractSuccessMessage(res);
      if (msg) showSuccess(null, msg);
    },
    onError: (error) => {
      handleError(error, showError);
    },
  });
};

export const useAddItemToList = () => {
  const queryClient = useQueryClient();
  const { showError } = useNotification();
  const { user } = useAuthState();

  return useMutation({
    mutationFn: ({ listId, listingId, note }) => favoriteListService.addItemToList(listId, listingId, note),
    onSuccess: (_, { listingId }) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.favoriteLists.mine(user?.id) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.favoriteLists.ofUser(user?.id) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.favoriteLists.containing(listingId) });
      // Success message backend'den Result.message ile gelebilir, burada ekstra mesaj göstermemek de yeterli
    },
    onError: (error) => {
      handleError(error, showError);
    },
  });
};

export const useRemoveItemFromList = () => {
  const queryClient = useQueryClient();
  const { showError } = useNotification();
  const { user } = useAuthState();

  return useMutation({
    mutationFn: ({ listId, listingId }) => favoriteListService.removeItemFromList(listId, listingId),
    onSuccess: (_, { listingId }) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.favoriteLists.mine(user?.id) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.favoriteLists.ofUser(user?.id) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.favoriteLists.containing(listingId) });
      // Success toast backend message'e bırakılabilir veya sessiz geçilebilir
    },
    onError: (error) => {
      handleError(error, showError);
    },
  });
};

export const useLikeFavoriteList = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (listId) => favoriteListService.likeList(listId),
    onSuccess: (_, listId) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.favoriteLists.detail(listId) });
    },
  });
};

export const useUnlikeFavoriteList = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (listId) => favoriteListService.unlikeList(listId),
    onSuccess: (_, listId) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.favoriteLists.detail(listId) });
    },
  });
};
