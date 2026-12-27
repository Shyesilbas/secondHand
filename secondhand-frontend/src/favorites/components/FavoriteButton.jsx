import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Heart } from 'lucide-react';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { useLoginPrompt } from '../../auth/hooks/useLoginPrompt.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { getListingFavoriteCount } from '../favorites.js';
import { favoriteService } from '../services/favoriteService.js';

/** Heart of a listing; hidden on the user's own listing. The surface comes from `className`. */
const FavoriteButton = ({ listingId, listing, className }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { isAuthenticated, user } = useAuthState();
  const { showSuccess, showError } = useNotification();
  const promptLogin = useLoginPrompt();

  const serverFavorited = Boolean(listing?.favoriteStats?.isFavorited ?? listing?.favoriteStats?.favorited);
  // The toggle answer fills in until the refetched listing arrives; from then on the listing decides again.
  const serverVersion = `${listingId}:${serverFavorited}:${getListingFavoriteCount(listing)}`;
  const [toggled, setToggled] = useState(null);
  const isFavorited = toggled?.serverVersion === serverVersion ? toggled.isFavorited : serverFavorited;

  const toggle = useMutation({
    mutationFn: () => favoriteService.toggleFavorite(listingId),
    onSuccess: (response) => {
      const nowFavorited = Boolean(response.isFavorited ?? response.favorited);
      setToggled({ serverVersion, isFavorited: nowFavorited });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.favorites.all });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.listings.all });
      showSuccess(
        null,
        nowFavorited
          ? t('favorite_msg_button_added', 'Favorilere eklendi')
          : t('favorite_msg_button_removed', 'Favorilerden çıkarıldı'),
      );
    },
    onError: (error) =>
      showError(null, getErrorMessage(error, t('favorite_msg_update_favorites_failed', 'Favoriler güncellenemedi'))),
  });

  if (user && listing?.sellerId && String(user.id) === String(listing.sellerId)) return null;

  const label = isFavorited
    ? t('favorite_remove_label', 'Favorilerden çıkar')
    : t('favorite_add_label', 'Favorilere ekle');

  return (
    <button
      type="button"
      onClick={() => (isAuthenticated ? toggle.mutate() : promptLogin())}
      disabled={toggle.isPending}
      aria-label={label}
      aria-pressed={isFavorited}
      title={label}
      className={className}
    >
      <Heart
        className={`h-5 w-5 ${isFavorited ? 'fill-current text-status-error' : ''} ${toggle.isPending ? 'animate-pulse motion-reduce:animate-none' : ''}`}
        strokeWidth={1.5}
        aria-hidden
      />
    </button>
  );
};

export default FavoriteButton;
