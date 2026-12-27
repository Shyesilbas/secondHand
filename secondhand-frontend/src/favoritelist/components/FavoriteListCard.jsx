import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Lock, MoreVertical, Package, Pencil, Trash2 } from 'lucide-react';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { IconButton, Menu, MenuItem } from '../../common/components/ui/index.js';
import { ROUTES } from '../../common/constants/routes.js';
import { formatCurrency } from '../../common/formatters.js';
import { fitCloudinaryUrl } from '../../common/utils/imageOptimizer.js';
import { useConfirmDeleteList } from '../hooks/useListActions.js';
import FavoriteListModal from './FavoriteListModal.jsx';
import ListLikeButton from './ListLikeButton.jsx';

/** Like a listing card: the photo, then the text straight on the page. */
const FavoriteListCard = ({ list }) => {
  const { t } = useTranslation();
  const { user } = useAuthState();
  const [showEditModal, setShowEditModal] = useState(false);
  const confirmDelete = useConfirmDeleteList();
  const isOwner = user && list.ownerId === user.id;
  const cover = list.previewImageUrl || list.coverImageUrl;

  return (
    <article className="relative min-w-0">
      <Link to={ROUTES.FAVORITE_LIST_DETAIL(list.id)} className="group block rounded-lg focus-ring">
        <span className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-secondary-200 text-text-muted">
          {cover ? (
            <img
              src={fitCloudinaryUrl(cover, { width: 480, height: 480 })}
              alt=""
              loading="lazy"
              className="h-full w-full object-contain transition-transform duration-slow ease-out group-hover:scale-105 motion-reduce:transform-none"
            />
          ) : (
            <Package className="h-8 w-8" strokeWidth={1.5} aria-hidden />
          )}
        </span>
        <h3 className="mt-2.5 truncate text-base font-semibold text-text-primary">{list.name}</h3>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm tabular-nums text-text-tertiary">
          {!list.isPublic && <Lock className="h-3.5 w-3.5" strokeWidth={1.5} aria-label={t('private', 'Gizli')} />}
          <span>{t('favorite_list_item_total', '{{total}} ilan', { total: list.itemCount })}</span>
          {list.itemCount > 0 && (
            <>
              <span aria-hidden>·</span>
              <span>{formatCurrency(list.totalPrice, list.currency)}</span>
            </>
          )}
          {list.isPublic && list.likeCount > 0 && (
            <>
              <span aria-hidden>·</span>
              <span>{t('favorite_list_like_total', '{{total}} beğeni', { total: list.likeCount })}</span>
            </>
          )}
        </p>
      </Link>

      <div className="absolute right-2 top-2">
        {isOwner && (
          <Menu trigger={<IconButton icon={MoreVertical} label={t('options', 'Seçenekler')} variant="overlay" />}>
            <MenuItem icon={Pencil} opensDialog onSelect={() => setShowEditModal(true)}>
              {t('edit', 'Düzenle')}
            </MenuItem>
            <MenuItem icon={Trash2} danger opensDialog onSelect={() => confirmDelete(list.id)}>
              {t('delete', 'Sil')}
            </MenuItem>
          </Menu>
        )}
        {!isOwner && user && list.isPublic && <ListLikeButton list={list} variant="overlay" />}
      </div>

      <FavoriteListModal isOpen={showEditModal} onClose={() => setShowEditModal(false)} editList={list} />
    </article>
  );
};

export default FavoriteListCard;
