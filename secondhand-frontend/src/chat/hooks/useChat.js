import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { chatService } from '../services/chatService.js';
import { useChatRoomSocket } from './useChatRoomSocket.js';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { CHAT_DEFAULTS, CHAT_MESSAGE_TYPES } from '../chatConstants.js';
import { addMessage, markMessageDeleted, patchRoom, toChatRooms, toChronologicalMessages } from '../chatCache.js';
import { sameChatId } from '../chatIdUtils.js';

const nextPageParam = (lastPage, allPages) => (lastPage?.last ? undefined : allPages.length);

/** Chat rooms, the open room's messages and their actions. The query cache is the only copy of both lists. */
export const useChat = (options = {}) => {
  const { t } = useTranslation();
  const { user } = useAuthState();
  const { showSuccess, showError } = useNotification();
  const queryClient = useQueryClient();
  const [selectedChatRoom, setSelectedChatRoom] = useState(null);
  const enableChatRoomsFetch = options.enableChatRoomsFetch ?? false;
  const connectWebSocket = options.connectWebSocket ?? true;

  const userId = user?.id;
  const roomId = selectedChatRoom?.id;

  const {
    data: chatRoomsData,
    isLoading: isLoadingRooms,
    fetchNextPage: fetchMoreRooms,
    hasNextPage: hasMoreRooms,
    isFetchingNextPage: isFetchingMoreRooms,
  } = useInfiniteQuery({
    queryKey: QUERY_KEYS.chat.rooms(userId),
    queryFn: ({ pageParam }) => chatService.getUserChatRooms(pageParam),
    initialPageParam: 0,
    getNextPageParam: nextPageParam,
    enabled: Boolean(userId) && enableChatRoomsFetch,
    staleTime: CHAT_DEFAULTS.ROOM_STALE_TIME_MS,
    gcTime: CHAT_DEFAULTS.ROOM_CACHE_TIME_MS,
  });

  const {
    data: chatMessagesData,
    isLoading: isLoadingMessages,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: QUERY_KEYS.chat.messages(userId, roomId),
    queryFn: ({ pageParam }) => chatService.getChatMessages(roomId, pageParam),
    initialPageParam: 0,
    getNextPageParam: nextPageParam,
    enabled: Boolean(userId && roomId),
    // Only the open room gets live messages, so a cached room may have missed some: always refetch on open.
    staleTime: 0,
    gcTime: CHAT_DEFAULTS.MESSAGE_CACHE_TIME_MS,
  });

  const messages = useMemo(() => toChronologicalMessages(chatMessagesData), [chatMessagesData]);
  const chatRooms = useMemo(() => toChatRooms(chatRoomsData), [chatRoomsData]);
  const totalRooms = chatRoomsData?.pages?.[0]?.totalElements ?? chatRooms.length;

  const updateRoom = useCallback(
    (chatRoomId, changes) =>
      queryClient.setQueryData(QUERY_KEYS.chat.rooms(userId), (data) => patchRoom(data, chatRoomId, changes)),
    [queryClient, userId],
  );

  const storeMessage = useCallback(
    (message) => {
      queryClient.setQueryData(QUERY_KEYS.chat.messages(userId, message.chatRoomId), (data) =>
        addMessage(data, message),
      );
      updateRoom(message.chatRoomId, {
        lastMessage: message.content,
        lastMessageTime: message.createdAt,
        lastMessageSenderId: message.senderId,
        lastMessageRemoved: false,
      });
    },
    [queryClient, updateRoom, userId],
  );

  const { mutate: markAsRead } = useMutation({
    mutationFn: (chatRoomId) => chatService.markMessagesAsRead(chatRoomId),
    onSuccess: (_, chatRoomId) => {
      updateRoom(chatRoomId, { unreadCount: 0 });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.badgeCounts(userId) });
    },
  });

  const showFailure = (error, fallback) => showError(t('error', 'Hata'), getErrorMessage(error, fallback));

  const { mutate: mutateSend } = useMutation({
    mutationFn: chatService.sendMessage,
    onSuccess: storeMessage,
    onError: (error) => showFailure(error, t('chat_send_failed', 'Mesaj gönderilemedi. Lütfen tekrar deneyin.')),
  });

  const { mutate: deleteMessage } = useMutation({
    mutationFn: (messageId) => chatService.deleteMessage(messageId),
    onSuccess: (_, messageId) => {
      queryClient.setQueryData(QUERY_KEYS.chat.messages(userId, roomId), (data) => markMessageDeleted(data, messageId));
      showSuccess(t('success', 'Başarılı'), t('chat_message_deleted', 'Mesaj silindi.'));
    },
    onError: (error) => showFailure(error, t('chat_message_delete_failed', 'Mesaj silinemedi.')),
  });

  const { mutate: deleteConversation } = useMutation({
    mutationFn: (chatRoomId) => chatService.deleteConversation(chatRoomId),
    onSuccess: (_, chatRoomId) => {
      setSelectedChatRoom((current) => (current?.id === chatRoomId ? null : current));
      queryClient.removeQueries({ queryKey: QUERY_KEYS.chat.messages(userId, chatRoomId) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.chat.rooms(userId) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.badgeCounts(userId) });
      showSuccess(t('success', 'Başarılı'), t('chat_conversation_deleted', 'Sohbet silindi.'));
    },
    onError: (error) => showFailure(error, t('chat_conversation_delete_failed', 'Sohbet silinemedi.')),
  });

  const handleSocketMessage = useCallback(
    (message) => {
      storeMessage(message);
      // The room is on screen, so what the other side writes is read right away.
      if (!sameChatId(message.senderId, userId)) markAsRead(message.chatRoomId);
    },
    [storeMessage, markAsRead, userId],
  );

  const handleSubscribed = useCallback(
    (subscribedRoomId) =>
      queryClient.invalidateQueries(
        { queryKey: QUERY_KEYS.chat.messages(userId, subscribedRoomId) },
        { cancelRefetch: false },
      ),
    [queryClient, userId],
  );

  const { isConnected } = useChatRoomSocket({
    userId,
    enabled: connectWebSocket,
    roomId,
    onMessage: handleSocketMessage,
    onSubscribed: handleSubscribed,
  });

  const selectChatRoom = useCallback(
    (chatRoom) => {
      setSelectedChatRoom(chatRoom);
      if (chatRoom?.id && chatRoom.unreadCount > 0) {
        setTimeout(() => markAsRead(chatRoom.id), CHAT_DEFAULTS.MARK_READ_DELAY_MS);
      }
    },
    [markAsRead],
  );

  const sendMessage = useCallback(
    (content) => {
      if (!roomId || !userId) return;
      const recipientId = [...(selectedChatRoom?.participantIds || [])].find((id) => !sameChatId(id, userId));
      if (!recipientId) return;
      mutateSend({ content, senderId: userId, recipientId, chatRoomId: roomId, messageType: CHAT_MESSAGE_TYPES.TEXT });
    },
    [roomId, selectedChatRoom?.participantIds, userId, mutateSend],
  );

  return {
    chatRooms,
    totalRooms,
    hasMoreRooms: Boolean(hasMoreRooms),
    isFetchingMoreRooms,
    fetchMoreRooms,
    isLoadingRooms,
    selectedChatRoom,
    selectChatRoom,
    messages,
    isLoadingMessages,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isConnected,
    sendMessage,
    deleteMessage,
    deleteConversation,
    createDirectChat: chatService.createOrGetDirectChat,
    createListingChat: chatService.createOrGetListingChat,
  };
};
