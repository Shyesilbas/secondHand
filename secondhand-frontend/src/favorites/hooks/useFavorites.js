import { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { favoriteService } from '../services/favoriteService.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { FAVORITE_DEFAULTS } from '../favoriteConstants.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';

export const useFavorites = (page = FAVORITE_DEFAULTS.PAGE, size = FAVORITE_DEFAULTS.PAGE_SIZE, options = {}) => {
    const { t } = useTranslation();
    const { user, isAuthenticated } = useAuthState();
    const isEnabled = options.enabled ?? true;
    const [currentPage, setCurrentPage] = useState(page);
    const notification = useNotification();
    const queryClient = useQueryClient();

    useEffect(() => {
        setCurrentPage(FAVORITE_DEFAULTS.PAGE);
    }, [user?.id]);

    const {
        data: favoritesData,
        isLoading,
        error,
        refetch
    } = useQuery({
        queryKey: QUERY_KEYS.favorites.page(user?.id, currentPage, size),
        queryFn: () => favoriteService.getMyFavorites({ page: currentPage, size }),
        enabled: !!(isAuthenticated && user?.id) && isEnabled,
        staleTime: FAVORITE_DEFAULTS.STALE_TIME_MS,
        gcTime: FAVORITE_DEFAULTS.GC_TIME_MS,
        placeholderData: (previousData) => previousData
    });

    const favorites = favoritesData?.content || [];
    const pagination = {
        number: favoritesData?.number ?? FAVORITE_DEFAULTS.PAGE,
        size: favoritesData?.size ?? size,
        totalPages: favoritesData?.totalPages ?? 0,
        totalElements: favoritesData?.totalElements ?? 0,
    };

    const loadPage = useCallback((newPage) => {
        setCurrentPage(newPage);
    }, []);

    const toggleFavoriteMutation = useMutation({
        mutationFn: (listing) => favoriteService.toggleFavorite(listing.id),
        onSuccess: (response, listing) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.favorites.byUser(user?.id) });

            notification.showSuccess(
                null,
                response.isFavorited ? t('favorite_msg_added_to_favorites', 'Favorilere eklendi') : t('favorite_msg_removed_from_favorites', 'Favorilerden çıkarıldı')
            );

            return {
                ...listing.favoriteStats,
                isFavorited: response.isFavorited,
                favoriteCount: response.favoriteCount
            };
        },
        onError: (err) => {
            notification.showError(
                null,
                getErrorMessage(err, t('favorite_msg_toggle_favorite_failed', 'Favori durumu güncellenemedi'))
            );
        }
    });

    const toggleFavorite = (listing) => {
        return toggleFavoriteMutation.mutateAsync(listing);
    };

    return {
        favorites,
        pagination,
        isLoading,
        error: error ? getErrorMessage(error, t('favorite_msg_load_favorites_failed', 'Favoriler yüklenemedi.') || 'Favoriler yüklenemedi.') : null,
        fetchFavorites: refetch, // Alias for backward compatibility
        loadPage,
        toggleFavorite,
    };
};
