import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Lock, MoreVertical, Pencil, Trash2, Package } from 'lucide-react';
import { useLikeFavoriteList, useUnlikeFavoriteList, useDeleteFavoriteList } from '../hooks/useFavoriteLists.js';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { ROUTES } from '../../common/constants/routes.js';
import { formatCurrency } from '../../common/formatters.js';
import FavoriteListModal from './FavoriteListModal.jsx';
import { useNotification } from '../../notification/NotificationContext.jsx';
import logger from '../../common/utils/logger.js';
const FavoriteListCard = ({ list, showOwner = false }) => {
  const { t } = useTranslation();
  const { user } = useAuthState();
  const notification = useNotification();
  const [showMenu, setShowMenu] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const likeMutation = useLikeFavoriteList();
  const unlikeMutation = useUnlikeFavoriteList();
  const deleteMutation = useDeleteFavoriteList();
  const isOwner = user && list.ownerId === user.id;
  const isLiked = list.isLikedByCurrentUser;
  const handleLikeToggle = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) return;
    try {
      if (isLiked) {
        await unlikeMutation.mutateAsync(list.id);
      } else {
        await likeMutation.mutateAsync(list.id);
      }
    } catch (error) {
      logger.error('Error toggling like:', error);
    }
  };
  const handleDelete = () => {
    notification.showConfirmation(
      t('favorite_list_delete_list_title', 'Listeyi sil'),
      t('favorite_list_delete_list_confirm', 'Bu listeyi silmek istediğinize emin misiniz? Bu işlem geri alınamaz.'),
      async () => {
        try {
          await deleteMutation.mutateAsync(list.id);
        } catch (error) {
          logger.error('Error deleting list:', error);
        }
      },
      { confirmLabel: t('delete', 'Sil'), danger: true },
    );
    setShowMenu(false);
  };
  const cover = list.previewImageUrl || list.coverImageUrl;
  return (
    <>
      <article className="relative rounded-md border border-border-light bg-background-primary shadow-sm transition duration-150 hover:border-border hover:shadow-md">
        <Link
          to={ROUTES.FAVORITE_LIST_DETAIL(list.id)}
          className="block rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          <div className="flex aspect-square items-center justify-center overflow-hidden rounded-t-md bg-secondary-200">
            {cover ? (
              <img src={cover} alt="" loading="lazy" className="h-full w-full object-cover" />
            ) : (
              <Package className="h-10 w-10 text-text-muted" strokeWidth={1.25} aria-hidden />
            )}
          </div>
          <div className="p-4">
            <h3 className="truncate text-sm font-medium text-text-primary">{list.name}</h3>
            {list.description && <p className="mt-1 line-clamp-2 text-sm text-text-tertiary">{list.description}</p>}
            <p className="mt-2 text-base font-semibold tabular-nums text-text-price">
              {formatCurrency(list.totalPrice, list.currency)}
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm tabular-nums text-text-tertiary">
              <span>{t('favorite_list_item_total', '{{total}} ilan', { total: list.itemCount })}</span>
              <span aria-hidden>·</span>
              {list.isPublic ? (
                <span>{t('favorite_list_like_total', '{{total}} beğeni', { total: list.likeCount })}</span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <Lock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden />
                  {t('private')}
                </span>
              )}
              {showOwner && (
                <>
                  <span aria-hidden>·</span>
                  <span className="truncate">{list.ownerName}</span>
                </>
              )}
            </p>
          </div>
        </Link>

        <div className="absolute right-3 top-3">
          {isOwner && (
            <button
              type="button"
              onClick={() => setShowMenu(!showMenu)}
              aria-label={t('options', 'Seçenekler')}
              aria-expanded={showMenu}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-background-primary text-text-secondary shadow-sm transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              <MoreVertical className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            </button>
          )}
          {showMenu && (
            <div className="absolute right-0 top-full z-10 mt-1 min-w-36 rounded border border-border bg-background-primary py-1 shadow-md">
              <button
                type="button"
                onClick={() => {
                  setShowEditModal(true);
                  setShowMenu(false);
                }}
                className="flex w-full items-center gap-2 px-4 py-2 text-sm text-text-secondary hover:bg-background-secondary hover:text-text-primary"
              >
                <Pencil className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                {t('edit')}
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="flex w-full items-center gap-2 px-4 py-2 text-sm text-status-error-text hover:bg-status-error-bg"
              >
                <Trash2 className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                {t('delete')}
              </button>
            </div>
          )}
          {list.isPublic && !isOwner && user && (
            <button
              type="button"
              onClick={handleLikeToggle}
              aria-pressed={Boolean(isLiked)}
              aria-label={isLiked ? t('unlike', 'Beğenmekten vazgeç') : t('like', 'Beğen')}
              className={`flex h-9 w-9 items-center justify-center rounded-full shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus ${isLiked ? 'bg-status-error text-white' : 'bg-background-primary text-text-secondary hover:text-text-primary'}`}
            >
              <Heart className={`h-4 w-4 ${isLiked ? 'fill-current' : ''}`} strokeWidth={1.5} aria-hidden />
            </button>
          )}
        </div>
      </article>

      <FavoriteListModal isOpen={showEditModal} onClose={() => setShowEditModal(false)} editList={list} />
    </>
  );
};

export default FavoriteListCard;
