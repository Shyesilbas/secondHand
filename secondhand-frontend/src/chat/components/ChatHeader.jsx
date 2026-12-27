import { useTranslation } from 'react-i18next';
import { ArrowLeft, Ban, EllipsisVertical, ExternalLink, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge, IconButton, Menu, MenuItem } from '../../common/components/ui/index.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { ROUTES } from '../../common/constants/routes.js';
import { useBlockUser } from '../../user/hooks/useBlocking.js';

const getInitials = (name) => {
  const cleaned = String(name || '').trim();
  if (!cleaned) return '?';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
};

const ChatHeader = ({
  selectedChatRoom,
  isConnected,
  onClose,
  onBack,
  onDeleteConversation,
  onConversationDeleted,
  isEmbedded = false,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const notification = useNotification();
  const blockMutation = useBlockUser();

  const handleBlockUser = () => {
    if (!selectedChatRoom?.otherParticipantId) return;
    notification.showConfirmation(
      t('block_user', 'Kullanıcıyı engelle'),
      t(
        'block_user_confirm',
        'Bu kullanıcıyı engellemek istiyor musun? İki taraf da birbirinin ilanlarını göremez, mesaj ve teklif gönderemez.',
      ),
      () => {
        blockMutation.mutate(selectedChatRoom.otherParticipantId, {
          onSuccess: () => {
            onClose?.();
          },
        });
      },
      { confirmLabel: t('block_user', 'Kullanıcıyı engelle'), danger: true },
    );
  };

  const handleListingTitleClick = () => {
    if (selectedChatRoom?.listingId) {
      navigate(ROUTES.LISTING_DETAIL(selectedChatRoom.listingId));
      if (!isEmbedded) onClose?.();
    }
  };

  const handleUserClick = () => {
    if (selectedChatRoom?.otherParticipantId) {
      navigate(ROUTES.USER_PROFILE(selectedChatRoom.otherParticipantId));
      if (!isEmbedded) onClose?.();
    }
  };

  const handleDeleteConversation = () => {
    notification.showConfirmation(
      t('chat_delete_title', 'Sohbet silinsin mi?'),
      t('chat_delete_text', 'Bu sohbet ve mesajları listenden kaldırılacak. Bu işlem geri alınamaz.'),
      () => {
        onDeleteConversation(selectedChatRoom.id);
        onConversationDeleted?.(selectedChatRoom.id);
        if (!isEmbedded) onClose?.();
      },
      { confirmLabel: t('delete', 'Sil'), danger: true },
    );
  };

  const headerName = selectedChatRoom?.otherParticipantName || selectedChatRoom?.title || t('chat', 'Sohbet');
  const listingLabel = selectedChatRoom?.listingTitle || '';
  const profileId = selectedChatRoom?.otherParticipantId;

  return (
    <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border-light bg-background-primary px-4 py-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        {isEmbedded && onBack && (
          <IconButton icon={ArrowLeft} label={t('back', 'Geri')} size="sm" onClick={onBack} className="lg:hidden" />
        )}

        <div
          aria-hidden
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-background-tertiary text-sm font-semibold text-text-secondary"
        >
          {getInitials(headerName)}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {profileId ? (
              <button
                type="button"
                onClick={handleUserClick}
                className="truncate rounded-sm text-left text-sm font-semibold text-text-primary transition-colors duration-150 hover:text-text-link hover:underline focus-ring"
                title={t('view_user_profile', 'Kullanıcı profilini görüntüle')}
              >
                {headerName}
              </button>
            ) : (
              <span className="truncate text-sm font-semibold text-text-primary">{headerName}</span>
            )}
            {!isConnected && (
              <Badge variant="neutral" size="sm" dot className="shrink-0">
                {t('chat_offline', 'Çevrimdışı')}
              </Badge>
            )}
          </div>

          {Boolean(listingLabel) && selectedChatRoom?.listingId && (
            <button
              type="button"
              onClick={handleListingTitleClick}
              className="mt-0.5 flex max-w-full items-center gap-1 rounded-sm text-left text-sm text-text-link transition-colors duration-150 hover:text-text-linkHover hover:underline focus-ring"
              title={listingLabel}
            >
              <span className="truncate">{listingLabel}</span>
              <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={1.5} aria-hidden />
            </button>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {(onDeleteConversation || profileId) && (
          <Menu trigger={<IconButton icon={EllipsisVertical} label={t('options', 'Seçenekler')} size="sm" />}>
            {profileId && (
              <MenuItem icon={Ban} opensDialog onSelect={handleBlockUser}>
                {t('block_user', 'Kullanıcıyı engelle')}
              </MenuItem>
            )}
            {onDeleteConversation && (
              <MenuItem icon={Trash2} danger opensDialog onSelect={handleDeleteConversation}>
                {t('delete_chat', 'Sohbeti Sil')}
              </MenuItem>
            )}
          </Menu>
        )}

        {!isEmbedded && onClose && <IconButton icon={X} label={t('close', 'Kapat')} size="sm" onClick={onClose} />}
      </div>
    </header>
  );
};

export default ChatHeader;
