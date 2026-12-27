import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageCircle, Search } from 'lucide-react';
import ChatRoomListItem from './ChatRoomListItem.jsx';
import { Button, EmptyState, Skeleton } from '../../common/components/ui/index.js';
import { SearchPill } from '../../common/components/ui/PillControls.jsx';

const ChatListSkeleton = () => {
  const { t } = useTranslation();
  return (
    <div className="space-y-1 px-2" aria-busy="true" aria-label={t('loading_conversations', 'Sohbetler yükleniyor...')}>
      {[1, 2, 3, 4, 5].map((row) => (
        <div key={row} className="flex items-start gap-3 px-3 py-3">
          <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3 w-12" />
            </div>
            <Skeleton className="h-3.5 w-3/4" />
          </div>
        </div>
      ))}
    </div>
  );
};

const ChatList = ({
  chatRooms,
  totalRooms,
  hasMoreRooms,
  isFetchingMoreRooms,
  onLoadMoreRooms,
  isLoadingRooms,
  selectedChatRoom,
  userId,
  onChatRoomSelect,
  onBrowseListings,
  onDeleteConversation,
}) => {
  const { t } = useTranslation();
  const [searchTerm, setSearchTerm] = useState('');

  const filteredChatRooms = chatRooms.filter((room) => {
    if (!searchTerm.trim()) return true;
    const searchLower = searchTerm.toLocaleLowerCase('tr').trim();
    return (
      room.otherParticipantName?.toLocaleLowerCase('tr').includes(searchLower) ||
      room.listingTitle?.toLocaleLowerCase('tr').includes(searchLower) ||
      room.title?.toLocaleLowerCase('tr').includes(searchLower) ||
      room.roomName?.toLocaleLowerCase('tr').includes(searchLower) ||
      room.lastMessage?.toLocaleLowerCase('tr').includes(searchLower)
    );
  });

  const activeCount = searchTerm.trim() ? filteredChatRooms.length : (totalRooms ?? chatRooms.length);

  return (
    <div className="flex h-full min-h-0 flex-col bg-background-primary">
      <header className="shrink-0 space-y-4 p-4">
        <h1 className="flex items-baseline gap-2 text-xl font-bold tracking-tight text-text-primary">
          {t('messages', 'Mesajlar')}
          {activeCount > 0 && (
            <span className="text-sm font-medium tabular-nums text-text-tertiary">{activeCount}</span>
          )}
        </h1>
        <SearchPill
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={t('search_conversations', 'Sohbetlerde ara...')}
        />
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {isLoadingRooms ? (
          <ChatListSkeleton />
        ) : chatRooms.length === 0 ? (
          <EmptyState
            icon={MessageCircle}
            size="compact"
            title={t('no_messages_yet', 'Henüz mesaj yok')}
            description={t(
              'start_a_conversation_with_a_seller_to_se',
              'Mesajlarını burada görmek için bir satıcıyla sohbete başla',
            )}
            primaryAction={
              onBrowseListings
                ? { label: t('browse_listings', 'İlanlara Gözat'), onClick: onBrowseListings }
                : undefined
            }
          />
        ) : filteredChatRooms.length === 0 ? (
          <EmptyState
            icon={Search}
            size="compact"
            title={t('no_conversations_found', 'Sohbet bulunamadı')}
            description={t('try_adjusting_your_search_terms', 'Arama terimlerini değiştirmeyi dene')}
            primaryAction={{ label: t('clear_search', 'Aramayı temizle'), onClick: () => setSearchTerm('') }}
            className="border-0 py-12"
          />
        ) : (
          <ul className="space-y-1 px-2 pb-2">
            {filteredChatRooms.map((room) => (
              <ChatRoomListItem
                key={room.id}
                room={room}
                userId={userId}
                isSelected={selectedChatRoom?.id === room.id}
                onClick={() => onChatRoomSelect(room)}
                onDeleteConversation={onDeleteConversation}
              />
            ))}
          </ul>
        )}

        {!isLoadingRooms && hasMoreRooms && (
          <div className="flex justify-center px-4 py-3">
            <Button variant="soft" size="sm" onClick={() => onLoadMoreRooms?.()} disabled={isFetchingMoreRooms}>
              {isFetchingMoreRooms
                ? t('loading_conversations', 'Sohbetler yükleniyor...')
                : t('load_more_conversations', 'Daha fazla sohbet yükle')}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatList;
