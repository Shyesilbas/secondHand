import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import { Badge, IconButton } from '../../common/components/ui/index.js';
import { formatDateTime, formatSmartEmailDate } from '../../common/formatters.js';
import { CHAT_ROOM_TYPES } from '../chatConstants.js';
import { sameChatId } from '../chatIdUtils.js';

const getInitials = (title) => {
  const cleaned = String(title || '').trim();
  if (!cleaned) return '?';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
};

const ChatRoomListItem = ({ room, isSelected, onClick, userId, onDeleteConversation }) => {
  const { t } = useTranslation();
  const unreadCount = room.unreadCount || 0;
  const hasUnread = unreadCount > 0;

  const title = room.otherParticipantName || room.listingTitle || room.roomName || room.title || t('user', 'Kullanıcı');

  const subtitle =
    room.roomType === CHAT_ROOM_TYPES.LISTING
      ? t('chat_listing_subtitle', 'İlan sohbeti')
      : room.roomType === CHAT_ROOM_TYPES.DIRECT
        ? t('chat_direct_subtitle', 'Direkt mesaj')
        : '';

  // The other side is already named in the title.
  const isOwnLastMessage = Boolean(room.lastMessageSenderId) && sameChatId(room.lastMessageSenderId, userId);

  return (
    <li className="group relative">
      <button
        type="button"
        onClick={onClick}
        aria-current={isSelected ? 'true' : undefined}
        className={`flex w-full items-start gap-3 rounded-md px-3 py-3 text-left transition-colors duration-150 focus-ring focus-visible:ring-inset ${
          isSelected ? 'bg-background-tertiary' : 'hover:bg-background-secondary'
        }`}
      >
        <div
          aria-hidden
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-text-secondary ${
            isSelected ? 'bg-secondary-200' : 'bg-background-tertiary'
          }`}
        >
          {getInitials(title)}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`truncate text-sm ${
                hasUnread ? 'font-bold text-text-primary' : 'font-semibold text-text-primary'
              }`}
            >
              {title}
            </span>

            <div className="flex shrink-0 items-center gap-1.5 transition-opacity duration-150 md:group-hover:opacity-0 md:group-focus-within:opacity-0">
              {hasUnread && (
                <Badge variant="primary" size="sm">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </Badge>
              )}
              {room.lastMessageTime && (
                <time
                  dateTime={room.lastMessageTime}
                  className={`whitespace-nowrap text-sm tabular-nums ${
                    hasUnread ? 'font-medium text-text-primary' : 'text-text-tertiary'
                  }`}
                >
                  {formatSmartEmailDate(room.lastMessageTime) || formatDateTime(room.lastMessageTime)}
                </time>
              )}
            </div>
          </div>

          {room.listingTitle && <p className="mt-0.5 truncate text-sm text-text-secondary">{room.listingTitle}</p>}

          <p
            className={`mt-0.5 line-clamp-1 text-sm ${hasUnread ? 'font-medium text-text-primary' : 'text-text-tertiary'}`}
          >
            {room.lastMessageRemoved ? (
              <span className="italic">
                {t('last_message_removed_by_moderation', 'Bu mesaj sistem tarafından silindi.')}
              </span>
            ) : room.lastMessage ? (
              <>
                {isOwnLastMessage && `${t('you', 'Sen')}: `}
                {room.lastMessage}
              </>
            ) : (
              subtitle
            )}
          </p>
        </div>
      </button>

      {onDeleteConversation && (
        <div className="pointer-events-none absolute right-3 top-2 hidden opacity-0 transition-opacity duration-150 md:block group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
          <IconButton
            icon={Trash2}
            label={`${t('delete_chat', 'Sohbeti Sil')}: ${title}`}
            variant="danger"
            size="sm"
            onClick={() => onDeleteConversation(room.id)}
            title={t('delete_chat', 'Sohbeti Sil')}
          />
        </div>
      )}
    </li>
  );
};

export default ChatRoomListItem;
