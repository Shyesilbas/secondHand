import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { Heart } from 'lucide-react';
import { favoriteService } from '../services/favoriteService.js';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { FavoriteStatsDTO } from '../favorites.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { useLoginPrompt } from '../../auth/hooks/useLoginPrompt.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';

const FavoriteButton = ({
  listingId,
  sellerId = null,
  listing = null,
  initialIsFavorited = false,
  initialCount = 0,
  onToggle,
  size = 'md',
  showCount = true,
  // 'outline' is the bordered icon button; 'ghost' is borderless for use inside a card body.
  variant = 'outline',
  // Replaces the variant classes entirely (layout, border, colors); the favorited color stays on the icon.
  className = '',
}) => {
  const { t } = useTranslation();

  const queryClient = useQueryClient();
  const { isAuthenticated, user } = useAuthState();
  const { showSuccess, showError } = useNotification();
  const promptLogin = useLoginPrompt();
  const serverFavorited =
    listing?.favoriteStats?.isFavorited ?? listing?.favoriteStats?.favorited ?? initialIsFavorited;
  const serverCount = listing?.favoriteStats?.favoriteCount ?? initialCount;
  // The toggle answer fills in until the refetched listing arrives; from then on the listing decides again.
  const serverVersion = `${listingId}:${serverFavorited}:${serverCount}`;
  const [toggled, setToggled] = useState(null);
  const current = toggled?.serverVersion === serverVersion ? toggled : null;
  const isFavorited = current?.isFavorited ?? serverFavorited;
  const favoriteCount = current?.favoriteCount ?? serverCount;
  const [isLoading, setIsLoading] = useState(false);

  const sizeConfig = {
    sm: { button: 'w-8 h-8', icon: 'w-4 h-4', text: 'text-xs' },
    md: { button: 'w-10 h-10', icon: 'w-5 h-5', text: 'text-sm' },
    lg: { button: 'w-12 h-12', icon: 'w-6 h-6', text: 'text-base' },
  };
  const config = sizeConfig[size] || sizeConfig.md;

  const actualSellerId = sellerId || listing?.sellerId || null;
  const isCurrentUserSeller =
    user &&
    actualSellerId &&
    (user.id === actualSellerId || user.id === String(actualSellerId) || String(user.id) === String(actualSellerId));

  if (isCurrentUserSeller) return null;

  const handleToggle = async (event) => {
    event.preventDefault();
    event.stopPropagation();

    if (!isAuthenticated) {
      promptLogin();
      return;
    }

    if (isLoading) return;
    setIsLoading(true);

    try {
      const response = await favoriteService.toggleFavorite(listingId);
      const statsDto = {
        ...FavoriteStatsDTO,
        listingId: response.listingId,
        favoriteCount: response.favoriteCount,
        isFavorited: response.isFavorited ?? response.favorited,
      };

      setToggled({ serverVersion, isFavorited: statsDto.isFavorited, favoriteCount: statsDto.favoriteCount });

      // Invalidate React Query caches so all listing cards and detail pages sync immediately
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.favorites.all });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.listings.all });

      showSuccess(
        null,
        statsDto.isFavorited
          ? t('favorite_msg_button_added', 'Favorilere eklendi')
          : t('favorite_msg_button_removed', 'Favorilerden çıkarıldı'),
      );

      if (onToggle) onToggle(statsDto);
    } catch (error) {
      const message = getErrorMessage(error, t('favorite_msg_update_favorites_failed', 'Favoriler güncellenemedi'));
      showError(null, message);
    } finally {
      setIsLoading(false);
    }
  };

  const ghostButtonClass = `${config.button} rounded flex items-center justify-center transition-colors duration-150 hover:bg-background-tertiary ${
    isFavorited ? '' : 'text-text-tertiary hover:text-status-error'
  }`;

  const defaultButtonClass =
    variant === 'ghost'
      ? ghostButtonClass
      : size === 'sm'
        ? `h-8 w-8 rounded border border-border bg-background-primary flex items-center justify-center transition-colors duration-150 ${
            isFavorited
              ? 'text-status-error hover:border-card-border-hover'
              : 'text-text-secondary hover:text-status-error hover:border-card-border-hover'
          }`
        : `${config.button} rounded border border-border flex items-center justify-center transition-colors duration-150 ${
            isFavorited
              ? 'bg-background-secondary text-status-error'
              : 'bg-background-primary text-text-secondary hover:text-status-error hover:border-card-border-hover'
          }`;

  const buttonClass = className || defaultButtonClass;

  const ButtonContent = (
    <button
      type="button"
      onClick={handleToggle}
      className={buttonClass}
      disabled={isLoading}
      aria-label={
        isFavorited ? t('favorite_remove_label', 'Favorilerden çıkar') : t('favorite_add_label', 'Favorilere ekle')
      }
      title={
        isFavorited ? t('favorite_remove_label', 'Favorilerden çıkar') : t('favorite_add_label', 'Favorilere ekle')
      }
    >
      <Heart
        className={`${size === 'sm' ? 'w-4 h-4' : config.icon} ${isFavorited ? 'fill-current text-status-error' : ''} ${isLoading ? 'animate-pulse' : ''}`}
        strokeWidth={1.5}
      />
    </button>
  );

  if (showCount) {
    return (
      <div className="flex items-center gap-1">
        {ButtonContent}
        <span className={`${config.text} text-text-secondary tabular-nums`}>{favoriteCount}</span>
      </div>
    );
  }

  return ButtonContent;
};

export default FavoriteButton;
