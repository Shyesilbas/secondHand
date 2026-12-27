# Chat & Real-Time Messaging UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`chat`](../../../src/main/java/com/serhat/secondhand/chat/README.md)
> - **Architecture Deep Dive:** [`docs/websocket-stomp-and-chat-architecture.md`](../../../docs/websocket-stomp-and-chat-architecture.md)

Direct messages between buyer and seller, with offers inside the conversation.

## 1. Route Map

- `/chat` redirects to `/inbox?tab=chat` (`AppRoutes.jsx`, `?room=` is kept); `ChatPage` renders inside `InboxPage`.
- `ChatWindow` also opens as a popup from `ContactSellerButton`.

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.chat.messages(userId, roomId)` | `useChat.js` |
| `QUERY_KEYS.chat.rooms(userId)` | `useChat.js` |

| Invalidated / updated key | By |
|---|---|
| `QUERY_KEYS.badgeCounts(userId)` | `useChat.js` |
| `QUERY_KEYS.chat.messages(currentUserId, message.chatRoomId)` | `InChatOfferCard.jsx` |
| `QUERY_KEYS.chat.messages(userId, chatRoomId)` | `useChat.js` |
| `QUERY_KEYS.chat.messages(userId, message.chatRoomId)` | `useChat.js` |
| `QUERY_KEYS.chat.messages(userId, roomId)` | `useChat.js` |
| `QUERY_KEYS.chat.messages(userId, subscribedRoomId)` | `useChat.js` |
| `QUERY_KEYS.chat.rooms(userId)` | `useChat.js` |
| `QUERY_KEYS.offers.all` | `InChatOfferCard.jsx` |

## 3. Real-Time Messages
- `useChat` is the only entry point for rooms, messages and their actions; the query cache is the only copy of both lists. `chatCache.js` holds the pure cache updaters.
- `useChatRoomSocket` runs on `common/hooks/useStompConnection.js`. It subscribes to `/topic/chat/{roomId}` while a room is open, sends `/app/chat.joinRoom` and `/app/chat.leaveRoom`, and subscribes again after a reconnect.
- After every (re)subscription the open room is refetched, because messages sent while the socket was down are not replayed.
- Sending, deleting and marking as read go over REST (`chatService`); failures are shown as a notification.
- Rooms and messages are infinite queries; older pages load on demand.

- `MessageList` separates days and groups messages one person sends within five minutes under one time. Delete and report sit beside the bubble and stay visible on touch.

## 4. Offers in Chat (`InChatOfferCard`)
- An `OFFER` message renders as a card. The receiver can accept or reject it there; the buyer of an accepted offer gets the checkout button (hidden while a sanction blocks checkout).
- Counter-offers are made on `/offers`. Hold and deadline rules: [`offer`](../offer/README.md).
