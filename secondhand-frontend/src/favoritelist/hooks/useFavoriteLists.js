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

/** Every write refreshes all list queries (own lists, profile lists, detail, "contains this listing"). */
const useListMutation = (mutationFn) => {
  const queryClient = useQueryClient();
  const { showSuccess, showError } = useNotification();
  return useMutation({
    mutationFn,
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.favoriteLists.all });
      const message = extractSuccessMessage(response);
      if (message) showSuccess(null, message);
    },
    onError: (error) => handleError(error, showError),
  });
};

export const useCreateFavoriteList = () => useListMutation((data) => favoriteListService.createList(data));

export const useUpdateFavoriteList = () =>
  useListMutation(({ listId, data }) => favoriteListService.updateList(listId, data));

export const useDeleteFavoriteList = () => useListMutation((listId) => favoriteListService.deleteList(listId));

export const useAddItemToList = () =>
  useListMutation(({ listId, listingId, note }) => favoriteListService.addItemToList(listId, listingId, note));

export const useRemoveItemFromList = () =>
  useListMutation(({ listId, listingId }) => favoriteListService.removeItemFromList(listId, listingId));

/** `mutate({ listId, liked })`: `liked` is the state the user wants. */
export const useToggleListLike = () =>
  useListMutation(({ listId, liked }) =>
    liked ? favoriteListService.likeList(listId) : favoriteListService.unlikeList(listId),
  );
