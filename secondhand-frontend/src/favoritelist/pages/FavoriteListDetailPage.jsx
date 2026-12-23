import PageContainer from '@/common/components/layout/PageContainer';
import { useTranslation } from "react-i18next";
import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Heart, Globe, Lock, MoreVertical, Pencil, Trash2, Share2, Package, X, ExternalLink, StickyNote } from 'lucide-react';
import { useFavoriteListById, useLikeFavoriteList, useUnlikeFavoriteList, useDeleteFavoriteList, useRemoveItemFromList } from '../hooks/useFavoriteLists.js';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { ROUTES } from '../../common/constants/routes.js';
import { formatCurrency } from '../../common/formatters.js';
import FavoriteListModal from '../components/FavoriteListModal.jsx';
import { useNotification } from '../../notification/NotificationContext.jsx';
import logger from '../../common/utils/logger.js';
import { Badge, PageHeader } from '../../common/components/ui/index.js';
import { FAVORITE_LIST_LISTING_STATUS } from '../favoriteListConstants.js';
import { buttonClasses } from '../../common/components/ui/Button.jsx';
const FavoriteListDetailPage = () => {
    const {
        t
    } = useTranslation();
    const {
        listId
    } = useParams();
    const navigate = useNavigate();
    const {
        user
    } = useAuthState();
    const notification = useNotification();
    const [showMenu, setShowMenu] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const {
        data: list,
        isLoading,
        error
    } = useFavoriteListById(listId);
    const likeMutation = useLikeFavoriteList();
    const unlikeMutation = useUnlikeFavoriteList();
    const deleteMutation = useDeleteFavoriteList();
    const removeItemMutation = useRemoveItemFromList();
    const isOwner = user && list?.ownerId === user.id;
    const isLiked = list?.isLikedByCurrentUser;
    const handleLikeToggle = async () => {
        if (!user) return;
        try {
            if (isLiked) {
                await unlikeMutation.mutateAsync(list.id);
            } else {
                await likeMutation.mutateAsync(list.id);
            }
        } catch (err) {
            logger.error('Error toggling like:', err);
        }
    };
    const handleDelete = () => {
        notification.showConfirmation(t('favorite_list_delete_list_title', 'Listeyi sil'), t('favorite_list_delete_list_confirm', 'Bu listeyi silmek istediğinize emin misiniz? Bu işlem geri alınamaz.'), async () => {
            try {
                await deleteMutation.mutateAsync(list.id);
                navigate(-1);
            } catch (err) {
                logger.error('Error deleting list:', err);
            }
        });
        setShowMenu(false);
    };
    const handleRemoveItem = listingId => {
        notification.showConfirmation(t('favorite_list_remove_item_title', 'İlanı çıkar'), t('favorite_list_remove_item_confirm', 'Bu ilan listeden çıkarılsın mı?'), async () => {
            try {
                await removeItemMutation.mutateAsync({
                    listId: list.id,
                    listingId
                });
            } catch (err) {
                logger.error('Error removing item:', err);
            }
        });
    };
    const handleShare = async () => {
        const url = window.location.href;
        if (navigator.share) {
            try {
                await navigator.share({
                    title: list.name,
                    text: list.description || `A list by ${list.ownerName}`,
                    url
                });
            } catch (err) {
                logger.error('Error sharing:', err);
            }
        } else {
            navigator.clipboard.writeText(url);
            notification.showSuccess(null, t('favorite_list_link_copied', 'Bağlantı kopyalandı.'));
        }
    };
    if (isLoading) {
        return <div className="min-h-screen bg-background-page">
            <PageContainer className="py-8">
                <div className="animate-pulse space-y-6">
                    <div className="h-8 w-40 rounded bg-secondary-200" />
                    <div className="space-y-4 rounded border border-border-light shadow-sm bg-background-primary p-6">
                        <div className="h-6 w-1/2 rounded bg-secondary-200" />
                        <div className="h-4 w-3/4 rounded bg-secondary-200" />
                    </div>
                    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
                        {[...Array(4)].map((_, i) => <div key={i} className="overflow-hidden rounded border border-border-light bg-background-primary">
                            <div className="aspect-square bg-secondary-200" />
                            <div className="space-y-2 p-4">
                                <div className="h-4 rounded bg-secondary-200" />
                                <div className="h-4 w-1/2 rounded bg-secondary-200" />
                            </div>
                        </div>)}
                    </div>
                </div>
            </PageContainer>
        </div>;
    }
    if (error || !list) {
        return <div className="flex min-h-screen items-center justify-center bg-background-page px-4">
            <div className="text-center">
                <Package className="mx-auto mb-4 block h-5 w-5 shrink-0 text-text-muted" strokeWidth={1.5} aria-hidden />
                <h2 className="text-lg font-semibold text-text-primary">{t('favorite_list_not_found_title', 'Liste bulunamadı')}</h2>
                <p className="mt-2 text-sm text-text-tertiary">{t('favorite_list_not_found_body', 'Bu liste silinmiş olabilir veya erişim izniniz olmayabilir.')}</p>
                <button type="button" onClick={() => navigate(-1)} className={`${buttonClasses()} mt-6`}>
                    {t('favorite_list_back', 'Geri dön')}
                </button>
            </div>
        </div>;
    }
    return <div className="min-h-screen bg-background-page">
        <PageContainer className="space-y-6 p-4 sm:p-6">
            <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-2 text-sm font-medium text-text-secondary transition hover:text-text-primary">
                <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />{t("back")}</button>

            <div className="overflow-hidden rounded border border-border-light bg-background-primary">
                <div className="border-b border-border-light bg-background-secondary px-4 py-5 sm:px-6">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0 flex-1">
                            <PageHeader
                                title={list.name}
                                subtitle={list.description || undefined}
                                badge={
                                    <Badge variant={list.isPublic ? 'neutral' : 'muted'} icon={list.isPublic ? Globe : Lock}>
                                        {list.isPublic ? t("public") : t("private")}
                                    </Badge>
                                }
                            />

                            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-text-tertiary">
                                <Link to={ROUTES.USER_PROFILE(list.ownerId)} className="font-medium text-highlight transition hover:text-primary-700">{t("by")}{list.ownerName}
                                </Link>
                                <span>
                                    {list.itemCount} {list.itemCount === 1 ? 'item' : 'items'}
                                </span>
                                {list.isPublic ? <span className="inline-flex items-center gap-1">
                                    <Heart className="h-4 w-4 text-status-error" strokeWidth={1.5} />
                                    {list.likeCount} {list.likeCount === 1 ? 'like' : 'likes'}
                                </span> : null}
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3">
                            <div className="text-right">
                                <p className="text-xs font-medium text-text-tertiary">{t("total_value")}</p>
                                <p className="text-xl font-semibold tabular-nums text-text-primary sm:text-2xl">
                                    {formatCurrency(list.totalPrice, list.currency)}
                                </p>
                            </div>

                            {list.isPublic && !isOwner && user ? <button type="button" onClick={handleLikeToggle} className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${isLiked ? 'bg-status-error text-white' : 'bg-background-tertiary text-text-secondary hover:bg-secondary-200'}`} aria-label={isLiked ? t('list_unlike', 'Beğeniyi kaldır') : t('list_like', 'Listeyi beğen')}>
                                <Heart className={`h-5 w-5 ${isLiked ? 'fill-current' : ''}`} strokeWidth={1.5} />
                            </button> : null}

                            {list.isPublic ? <button type="button" onClick={handleShare} className="flex h-11 w-11 items-center justify-center rounded bg-background-tertiary text-text-secondary transition hover:bg-secondary-200" aria-label={t("share_list")}>
                                <Share2 className="h-5 w-5" strokeWidth={1.5} />
                            </button> : null}

                            {isOwner ? <div className="relative">
                                <button type="button" onClick={() => setShowMenu(!showMenu)} className="flex h-11 w-11 items-center justify-center rounded bg-background-tertiary text-text-secondary transition hover:bg-secondary-200" aria-label={t("list_actions")}>
                                    <MoreVertical className="h-5 w-5" strokeWidth={1.5} />
                                </button>

                                {showMenu ? <div className="absolute right-0 top-full z-10 mt-2 min-w-40 rounded border border-border bg-background-primary py-1 shadow-md">
                                    <button type="button" onClick={() => {
                                        setShowEditModal(true);
                                        setShowMenu(false);
                                    }} className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-text-secondary hover:bg-background-secondary">
                                        <Pencil className="h-4 w-4" strokeWidth={1.5} />{t("edit")}</button>
                                    <button type="button" onClick={handleDelete} className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-status-error-text hover:bg-background-secondary">
                                        <Trash2 className="h-4 w-4" strokeWidth={1.5} />{t("delete")}</button>
                                </div> : null}
                            </div> : null}
                        </div>
                    </div>
                </div>
            </div>

            {list.items && list.items.length > 0 ? <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 md:gap-4">
                {list.items.map(item => <div key={item.id} className="group overflow-hidden rounded border border-border-light bg-background-primary transition">
                    <div className="relative aspect-square bg-background-tertiary">
                        {item.listingImageUrl ? <img src={item.listingImageUrl} alt={item.listingTitle} className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center">
                            <Package className="h-12 w-12 text-secondary-300" strokeWidth={1.5} />
                        </div>}

                        {item.listingStatus !== FAVORITE_LIST_LISTING_STATUS.ACTIVE ? <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                            <span className="rounded-sm bg-status-error px-3 py-1 text-xs font-semibold text-white">
                                {item.listingStatus === FAVORITE_LIST_LISTING_STATUS.SOLD ? t('favorite_list_sold_label', 'Satıldı') : t('favorite_list_inactive_label', 'Pasif')}
                            </span>
                        </div> : null}

                        <div className="absolute right-2 top-2 flex gap-2 opacity-0 transition-opacity group-hover:opacity-100">
                            <Link to={ROUTES.LISTING_DETAIL(item.listingId)} className="flex h-8 w-8 items-center justify-center rounded bg-background-primary shadow-md transition hover:bg-background-secondary" aria-label={t("open_listing")}>
                                <ExternalLink className="h-4 w-4 text-text-secondary" strokeWidth={1.5} />
                            </Link>
                            {isOwner ? <button type="button" onClick={() => handleRemoveItem(item.listingId)} className="flex h-8 w-8 items-center justify-center rounded bg-background-primary shadow-md transition hover:bg-background-secondary" aria-label={t("remove_from_list")}>
                                <X className="h-4 w-4 text-status-error" strokeWidth={1.5} />
                            </button> : null}
                        </div>
                    </div>

                    <Link to={ROUTES.LISTING_DETAIL(item.listingId)} className="block p-3">
                        <h3 className="text-sm font-medium text-text-primary truncate transition">
                            {item.listingTitle}
                        </h3>
                        <p className="mt-1 font-semibold tabular-nums text-text-primary">
                            {formatCurrency(item.listingPrice, item.listingCurrency)}
                        </p>
                        {item.note ? <p className="mt-1 flex items-start gap-1 truncate text-xs text-text-tertiary">
                            <StickyNote className="mt-0.5 h-3 w-3 shrink-0 text-text-muted" strokeWidth={1.5} />
                            <span className="truncate">{item.note}</span>
                        </p> : null}
                    </Link>
                </div>)}
            </div> : <div className="rounded border border-dashed border-border-light bg-background-primary px-6 py-14 text-center">
                <Package className="mx-auto mb-4 block h-5 w-5 shrink-0 text-text-muted" strokeWidth={1.5} aria-hidden />
                <h3 className="text-sm font-medium text-text-primary">{t("this_list_is_empty")}</h3>
                <p className="mt-2 text-sm text-text-tertiary">
                    {isOwner ? t('list_empty_owner', 'İlan sayfalarındaki “Listeye ekle” ile ilan ekleyebilirsiniz.') : t('list_empty_visitor', 'Bu listede henüz ilan yok.')}
                </p>
            </div>}
        </PageContainer>

        <FavoriteListModal isOpen={showEditModal} onClose={() => setShowEditModal(false)} editList={list} />
    </div>;
};
export default FavoriteListDetailPage;