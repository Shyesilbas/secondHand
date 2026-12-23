import { useTranslation } from "react-i18next";
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Globe, Lock, MoreVertical, Pencil, Trash2, Package } from 'lucide-react';
import { useLikeFavoriteList, useUnlikeFavoriteList, useDeleteFavoriteList } from '../hooks/useFavoriteLists.js';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { ROUTES } from '../../common/constants/routes.js';
import { formatCurrency } from '../../common/formatters.js';
import FavoriteListModal from './FavoriteListModal.jsx';
import { useNotification } from '../../notification/NotificationContext.jsx';
import logger from '../../common/utils/logger.js';
const FavoriteListCard = ({
 list,
 showOwner = false
}) => {
 const {
 t
 } = useTranslation();
 const {
 user
 } = useAuthState();
 const notification = useNotification();
 const [showMenu, setShowMenu] = useState(false);
 const [showEditModal, setShowEditModal] = useState(false);
 const likeMutation = useLikeFavoriteList();
 const unlikeMutation = useUnlikeFavoriteList();
 const deleteMutation = useDeleteFavoriteList();
 const isOwner = user && list.ownerId === user.id;
 const isLiked = list.isLikedByCurrentUser;
 const handleLikeToggle = async e => {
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
 notification.showConfirmation(t('favorite_list_delete_list_title', 'Listeyi sil'), t('favorite_list_delete_list_confirm', 'Bu listeyi silmek istediğinize emin misiniz? Bu işlem geri alınamaz.'), async () => {
 try {
 await deleteMutation.mutateAsync(list.id);
 } catch (error) {
 logger.error('Error deleting list:', error);
 }
 });
 setShowMenu(false);
 };
 return <>
 <Link to={ROUTES.FAVORITE_LIST_DETAIL(list.id)} className="block group">
 <div className="bg-background-primary rounded border border-border-light overflow-hidden transition-colors duration-150">
 <div className="relative aspect-square bg-background-tertiary">
 {list.previewImageUrl || list.coverImageUrl ? <img src={list.previewImageUrl || list.coverImageUrl} alt={list.name} loading="lazy" className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center">
 <Package className="w-16 h-16 text-secondary-300" strokeWidth={1.5} />
 </div>}
 
 <div className="absolute top-3 left-3">
 <div className={`flex items-center gap-1 px-2 py-1 rounded-sm text-xs font-medium ${list.isPublic ? 'bg-background-secondary text-status-success-text' : 'bg-background-tertiary text-text-secondary'}`}>
 {list.isPublic ? <>
 <Globe className="w-3 h-3" strokeWidth={1.5} />{t("public")}</> : <>
 <Lock className="w-3 h-3" strokeWidth={1.5} />{t("private")}</>}
 </div>
 </div>

 {isOwner && <div className="absolute top-3 right-3">
 <button type="button" onClick={e => {
 e.preventDefault();
 e.stopPropagation();
 setShowMenu(!showMenu);
 }} aria-label={t("options", "Seçenekler")} className="flex h-8 w-8 items-center justify-center rounded bg-background-primary text-text-secondary shadow-sm transition-colors hover:bg-background-secondary hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus">
 <MoreVertical className="w-4 h-4" strokeWidth={1.5} aria-hidden />
 </button>
 
 {showMenu && <div className="absolute top-full right-0 mt-1 bg-background-primary rounded shadow-md border border-border py-1 min-w-36 z-10" onClick={e => e.stopPropagation()}>
 <button type="button" onClick={e => {
 e.preventDefault();
 setShowEditModal(true);
 setShowMenu(false);
 }} className="w-full flex items-center gap-2 px-4 py-2 text-sm text-text-secondary hover:bg-background-secondary hover:text-text-primary">
 <Pencil className="w-4 h-4" strokeWidth={1.5} aria-hidden />{t("edit")}</button>
 <button type="button" onClick={e => {
 e.preventDefault();
 handleDelete();
 }} className="w-full flex items-center gap-2 px-4 py-2 text-sm text-status-error-text hover:bg-status-error-bg">
 <Trash2 className="w-4 h-4" strokeWidth={1.5} aria-hidden />{t("delete")}</button>
 </div>}
 </div>}

 {list.isPublic && !isOwner && user && <button type="button" onClick={handleLikeToggle} aria-label={isLiked ? t("unlike", "Beğenmekten vazgeç") : t("like", "Beğen")} className={`absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus ${isLiked ? 'bg-status-error text-white' : 'bg-background-primary text-text-secondary hover:text-text-primary'}`}>
 <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} strokeWidth={1.5} aria-hidden />
 </button>}
 </div>

 <div className="p-4">
 <h3 className="truncate text-sm font-medium text-text-primary transition-colors">
 {list.name}
 </h3>
 
 {list.description && <p className="text-sm text-text-muted mt-1 line-clamp-2">
 {list.description}
 </p>}

 <div className="flex items-center justify-between mt-3 pt-3 border-t border-border-light">
 <div className="flex items-center gap-4 text-sm text-text-muted">
 <span>
 {list.itemCount} {list.itemCount === 1 ? 'item' : 'items'}
 </span>
 {list.isPublic && <span className="flex items-center gap-1">
 <Heart className="w-4 h-4" strokeWidth={1.5} />
 {list.likeCount}
 </span>}
 </div>
 <span className="font-semibold text-text-primary">
 {formatCurrency(list.totalPrice, list.currency)}
 </span>
 </div>

 {showOwner && <div className="mt-3 text-xs text-text-muted">{t("by")}{list.ownerName}
 </div>}
 </div>
 </div>
 </Link>

 <FavoriteListModal isOpen={showEditModal} onClose={() => setShowEditModal(false)} editList={list} />
 </>;
};
export default FavoriteListCard;