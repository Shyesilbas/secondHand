import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { followService } from '../services/followService.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { SECOND_MS, MINUTE_MS } from '../../common/constants/time.js';

export const useFollowStats = (userId, options = {}) => {
    const { t } = useTranslation();
    const normalizedUserId = userId ? String(userId) : null;
    const isEnabled = options.enabled ?? true;

    const {
        data: stats,
        isLoading,
        error,
        refetch
    } = useQuery({
        queryKey: QUERY_KEYS.follow.stats(normalizedUserId),
        queryFn: () => followService.getFollowStats(normalizedUserId),
        enabled: Boolean(normalizedUserId) && isEnabled,
        staleTime: 30 * SECOND_MS,
        gcTime: 5 * MINUTE_MS,
    });

    return {
        stats: stats || { followersCount: 0, followingCount: 0, isFollowing: false, notifyOnNewListing: false },
        isLoading,
        error: error ? getErrorMessage(error, t('follow_stats_failed', 'Takip bilgileri yüklenemedi.')) : null,
        refetch
    };
};

export const useFollow = (userId) => {
    const { t } = useTranslation();
    const { user } = useAuthState();
    const notification = useNotification();
    const queryClient = useQueryClient();
    const normalizedUserId = userId ? String(userId) : null;
    const isOwnProfile = user && normalizedUserId && String(user.id) === normalizedUserId;
    const canFollow = Boolean(user) && !isOwnProfile;

    const { stats, isLoading: statsLoading, refetch: refetchStats } = useFollowStats(normalizedUserId, {
        enabled: canFollow
    });

    const followMutation = useMutation({
        mutationFn: () => followService.follow(normalizedUserId),
        onSuccess: () => {
            // Stats plus both connection lists: the target gains or loses a follower, the viewer a followed user.
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.follow.all });
            notification.showSuccess(null, t('follow_started', 'Bu kullanıcıyı takip ediyorsunuz.'));
        },
        onError: (err) => {
            notification.showError(null, getErrorMessage(err, t('follow_failed', 'Kullanıcı takip edilemedi.')));
        }
    });

    const unfollowMutation = useMutation({
        mutationFn: () => followService.unfollow(normalizedUserId),
        onSuccess: () => {
            // Stats plus both connection lists: the target gains or loses a follower, the viewer a followed user.
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.follow.all });
            notification.showSuccess(null, t('follow_stopped', 'Takipten çıktınız.'));
        },
        onError: (err) => {
            notification.showError(null, getErrorMessage(err, t('unfollow_failed', 'Takipten çıkılamadı.')));
        }
    });

    const toggleNotificationsMutation = useMutation({
        mutationFn: () => followService.toggleNotifications(normalizedUserId),
        onSuccess: (response) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.follow.stats(normalizedUserId) });
            notification.showSuccess(
                t('follow_notifications_updated', 'Bildirim tercihi güncellendi'),
                response.notifyOnNewListing
                    ? t('follow_notifications_on', 'Yeni ilanlarda bildirim alacaksınız.')
                    : t('follow_notifications_off', 'Yeni ilan bildirimleri kapatıldı.')
            );
        },
        onError: (err) => {
            notification.showError(null, getErrorMessage(err, t('follow_notifications_failed', 'Bildirim tercihi güncellenemedi.')));
        }
    });

    const { mutateAsync: mutateFollow } = followMutation;
    const { mutateAsync: mutateUnfollow } = unfollowMutation;
    const { mutateAsync: mutateToggleNotifications } = toggleNotificationsMutation;

    const follow = useCallback(() => {
        return mutateFollow();
    }, [mutateFollow]);

    const unfollow = useCallback(() => {
        return mutateUnfollow();
    }, [mutateUnfollow]);

    const toggleFollow = useCallback(() => {
        if (stats.isFollowing) {
            return unfollow();
        } else {
            return follow();
        }
    }, [stats.isFollowing, follow, unfollow]);

    const toggleNotifications = useCallback(() => {
        return mutateToggleNotifications();
    }, [mutateToggleNotifications]);

    return {
        isFollowing: stats.isFollowing,
        followersCount: stats.followersCount,
        followingCount: stats.followingCount,
        notifyOnNewListing: stats.notifyOnNewListing,
        isLoading: statsLoading || followMutation.isPending || unfollowMutation.isPending,
        isToggling: followMutation.isPending || unfollowMutation.isPending,
        isTogglingNotifications: toggleNotificationsMutation.isPending,
        follow,
        unfollow,
        toggleFollow,
        toggleNotifications,
        refetch: refetchStats,
        isOwnProfile,
        canFollow,
    };
};

