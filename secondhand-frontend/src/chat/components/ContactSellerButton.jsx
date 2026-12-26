import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { MessageSquare as ChatBubbleLeftRightIcon } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext.jsx';
import { useChat } from '../hooks/useChat.js';
import ChatWindow from './ChatWindow.jsx';
import { sameChatId } from '../chatIdUtils.js';
import { buttonClasses } from '../../common/components/ui/Button.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { useLoginPrompt } from '../../auth/hooks/useLoginPrompt.js';
import { useRestrictionFlags } from '../../complaint/hooks/useComplaints.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
const ContactSellerButton = ({
  listing,
  className = '',
  isDirectChat = false,
  variant = 'primary',
  label,
  size = 'md',
}) => {
  const { t } = useTranslation();
  const {
    authState: { user, isAuthenticated },
  } = useAuth();
  const [isChatOpen, setIsChatOpen] = useState(false);
  const { canSendMessages } = useRestrictionFlags();
  const promptLogin = useLoginPrompt();
  const { showError } = useNotification();
  const {
    createListingChat,
    createDirectChat,
    selectChatRoom,
    sendMessage,
    deleteMessage,
    deleteConversation,
    messages,
    isLoadingMessages,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isConnected,
    selectedChatRoom,
  } = useChat({
    enableChatRoomsFetch: false,
    connectWebSocket: isChatOpen,
  });
  const targetUserId = listing.userId || listing.sellerId;
  if (sameChatId(targetUserId, user?.id)) {
    return null;
  }
  const messagingOff = listing.canSendMessage === false;
  let disabledTitle = null;
  if (!canSendMessages) disabledTitle = t('restricted_message', 'Hesabındaki kısıtlama nedeniyle mesaj gönderemezsin.');
  else if (messagingOff)
    disabledTitle = isDirectChat
      ? t('user_messages_off', 'Bu kullanıcı mesaj almıyor.')
      : t('listing_messages_off', 'Satıcı bu ilan için mesajları kapattı.');
  const handleContactSeller = async () => {
    if (!isAuthenticated) {
      promptLogin();
      return;
    }
    try {
      let chatRoom;
      if (isDirectChat) {
        chatRoom = await createDirectChat(targetUserId);
      } else {
        chatRoom = await createListingChat(listing.id, listing.title || listing.name || t('listing', 'İlan'));
      }
      selectChatRoom(chatRoom);
      setIsChatOpen(true);
    } catch (err) {
      showError(
        t('error', 'Hata'),
        getErrorMessage(err, t('chat_start_failed', 'Sohbet başlatılamadı. Lütfen tekrar deneyin.')),
      );
    }
  };
  return (
    <>
      <button
        type="button"
        onClick={handleContactSeller}
        className={`${buttonClasses(variant, size)} disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
        disabled={Boolean(disabledTitle)}
        title={disabledTitle || t('contact_seller')}
      >
        <ChatBubbleLeftRightIcon className="h-4 w-4" strokeWidth={1.5} aria-hidden />
        {label || t('contact_seller')}
      </button>

      {isChatOpen && (
        <ChatWindow
          isOpen={isChatOpen}
          onClose={() => setIsChatOpen(false)}
          selectedChatRoom={selectedChatRoom}
          messages={messages}
          onSendMessage={sendMessage}
          onDeleteMessage={deleteMessage}
          onDeleteConversation={deleteConversation}
          onConversationDeleted={() => setIsChatOpen(false)}
          isLoadingMessages={isLoadingMessages}
          fetchNextPage={fetchNextPage}
          hasNextPage={hasNextPage}
          isFetchingNextPage={isFetchingNextPage}
          isConnected={isConnected}
        />
      )}
    </>
  );
};
export default ContactSellerButton;
