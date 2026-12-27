import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Lock, MoreVertical, Package, Pencil, Share2, Trash2, X } from 'lucide-react';
import { useAuthState } from '../../auth/AuthContext.jsx';
import PageContainer from '../../common/components/layout/PageContainer.jsx';
import BackButton from '../../common/components/ui/BackButton.jsx';
import {
  Badge,
  EmptyState,
  IconButton,
  Menu,
  MenuItem,
  PageHeader,
  Skeleton,
  SkeletonGrid,
} from '../../common/components/ui/index.js';
import { ROUTES } from '../../common/constants/routes.js';
import { formatCurrency } from '../../common/formatters.js';
import { fitCloudinaryUrl } from '../../common/utils/imageOptimizer.js';
import logger from '../../common/utils/logger.js';
import { LISTING_GRID_GAP, LISTING_ROW_COLUMNS } from '../../listing/components/listingGridLayout.js';
import { LISTING_STATUS, listingStatusLabel } from '../../listing/types/index.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import FavoriteListModal from '../components/FavoriteListModal.jsx';
import ListLikeButton from '../components/ListLikeButton.jsx';
import { useFavoriteListById, useRemoveItemFromList } from '../hooks/useFavoriteLists.js';
import { useConfirmDeleteList } from '../hooks/useListActions.js';

const ListItem = ({ item, onRemove }) => {
  const { t } = useTranslation();
  const isActive = item.listingStatus === LISTING_STATUS.ACTIVE;
  // Visitors only need to know that it cannot be bought any more.
  const shownStatus = item.listingStatus === LISTING_STATUS.SOLD ? LISTING_STATUS.SOLD : LISTING_STATUS.INACTIVE;

  return (
    <article className="relative min-w-0">
      <Link to={ROUTES.LISTING_DETAIL(item.listingId)} className="block rounded-lg focus-ring">
        <span className="relative flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-secondary-200 text-text-muted">
          {item.listingImageUrl ? (
            <img
              src={fitCloudinaryUrl(item.listingImageUrl, { width: 480, height: 480 })}
              alt=""
              loading="lazy"
              className={`h-full w-full object-contain ${isActive ? '' : 'opacity-50'}`}
            />
          ) : (
            <Package className="h-8 w-8" strokeWidth={1.5} aria-hidden />
          )}
          {!isActive && (
            <span className="absolute left-2 top-2 rounded-full bg-background-primary px-2.5 py-1 text-sm font-semibold text-text-secondary shadow-sm">
              {listingStatusLabel(t, shownStatus)}
            </span>
          )}
        </span>
        <p
          className={`mt-2.5 text-base font-bold tabular-nums tracking-tight sm:text-lg ${isActive ? 'text-text-price' : 'text-text-tertiary'}`}
        >
          {formatCurrency(item.listingPrice, item.listingCurrency)}
        </p>
        <h2 className="mt-0.5 line-clamp-2 text-sm font-medium text-text-primary">{item.listingTitle}</h2>
        {item.note && <p className="mt-1 line-clamp-2 text-sm text-text-tertiary">{item.note}</p>}
      </Link>
      {onRemove && (
        <IconButton
          icon={X}
          label={`${t('remove_from_list', 'Listeden çıkar')}: ${item.listingTitle}`}
          variant="overlay"
          onClick={() => onRemove(item.listingId)}
          className="absolute right-2 top-2"
        />
      )}
    </article>
  );
};

const FavoriteListDetailPage = () => {
  const { t } = useTranslation();
  const { listId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthState();
  const notification = useNotification();
  const [showEditModal, setShowEditModal] = useState(false);
  const { data: list, isLoading, error } = useFavoriteListById(listId);
  const removeItem = useRemoveItemFromList();
  const confirmDelete = useConfirmDeleteList(() => navigate(ROUTES.FAVORITES_LISTS, { replace: true }));
  const isOwner = Boolean(user) && list?.ownerId === user.id;

  const handleRemoveItem = (listingId) =>
    notification.showConfirmation(
      t('favorite_list_remove_item_title', 'İlanı çıkar'),
      t('favorite_list_remove_item_confirm', 'Bu ilan listeden çıkarılsın mı?'),
      () => removeItem.mutate({ listId: list.id, listingId }),
      { confirmLabel: t('remove', 'Kaldır'), danger: true },
    );

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: list.name, text: list.description || list.name, url });
      } else {
        await navigator.clipboard.writeText(url);
        notification.showSuccess(null, t('favorite_list_link_copied', 'Bağlantı kopyalandı.'));
      }
    } catch (err) {
      // Closing the share sheet also lands here.
      logger.error('Error sharing list:', err);
    }
  };

  if (isLoading) {
    return (
      <PageContainer className="space-y-8 py-8">
        <Skeleton className="h-9 w-64" />
        <SkeletonGrid count={5} columns={LISTING_ROW_COLUMNS} gap={LISTING_GRID_GAP} />
      </PageContainer>
    );
  }

  if (error || !list) {
    return (
      <PageContainer className="py-16">
        <EmptyState
          icon={Package}
          titleAs="h1"
          title={t('favorite_list_not_found_title', 'Liste bulunamadı')}
          description={t('favorite_list_not_found_body', 'Bu liste silinmiş olabilir veya erişim iznin olmayabilir.')}
          primaryAction={{ label: t('favorite_list_back', 'Geri dön'), onClick: () => navigate(-1) }}
        />
      </PageContainer>
    );
  }

  const items = list.items ?? [];

  return (
    <div className="min-h-screen bg-background-page">
      <PageContainer className="py-8">
        <PageHeader
          back={<BackButton onClick={() => navigate(-1)} />}
          title={list.name}
          subtitle={list.description || undefined}
          badge={!list.isPublic && <Badge icon={Lock}>{t('private', 'Gizli')}</Badge>}
          actions={
            <>
              {list.isPublic && !isOwner && user && <ListLikeButton list={list} variant="soft" size="lg" />}
              {list.isPublic && (
                <IconButton
                  icon={Share2}
                  label={t('share_list', 'Listeyi paylaş')}
                  variant="soft"
                  size="lg"
                  onClick={handleShare}
                />
              )}
              {isOwner && (
                <Menu
                  trigger={
                    <IconButton
                      icon={MoreVertical}
                      label={t('list_actions', 'Liste işlemleri')}
                      variant="soft"
                      size="lg"
                    />
                  }
                >
                  <MenuItem icon={Pencil} opensDialog onSelect={() => setShowEditModal(true)}>
                    {t('edit', 'Düzenle')}
                  </MenuItem>
                  <MenuItem icon={Trash2} danger opensDialog onSelect={() => confirmDelete(list.id)}>
                    {t('delete', 'Sil')}
                  </MenuItem>
                </Menu>
              )}
            </>
          }
        />

        <p className="mt-3 flex flex-wrap items-center gap-x-2 text-sm tabular-nums text-text-secondary">
          <Link
            to={ROUTES.USER_PROFILE(list.ownerId)}
            className="rounded-sm font-semibold text-text-primary hover:underline focus-ring"
          >
            {list.ownerName}
          </Link>
          <span aria-hidden>·</span>
          <span>{t('favorite_list_item_total', '{{total}} ilan', { total: list.itemCount })}</span>
          {items.length > 0 && (
            <>
              <span aria-hidden>·</span>
              <span>
                {t('list_total', {
                  defaultValue: 'Toplam {{amount}}',
                  amount: formatCurrency(list.totalPrice, list.currency),
                })}
              </span>
            </>
          )}
          {list.isPublic && (
            <>
              <span aria-hidden>·</span>
              <span>{t('favorite_list_like_total', '{{total}} beğeni', { total: list.likeCount })}</span>
            </>
          )}
        </p>

        <div className="mt-8">
          {items.length > 0 ? (
            <div className={`grid ${LISTING_ROW_COLUMNS} ${LISTING_GRID_GAP}`}>
              {items.map((item) => (
                <ListItem key={item.id} item={item} onRemove={isOwner ? handleRemoveItem : undefined} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Package}
              title={t('this_list_is_empty', 'Bu liste boş')}
              description={
                isOwner
                  ? t('list_empty_owner', 'İlan sayfalarındaki “Listeye ekle” ile ilan ekleyebilirsin.')
                  : t('list_empty_visitor', 'Bu listede henüz ilan yok.')
              }
            />
          )}
        </div>
      </PageContainer>

      <FavoriteListModal isOpen={showEditModal} onClose={() => setShowEditModal(false)} editList={list} />
    </div>
  );
};

export default FavoriteListDetailPage;
