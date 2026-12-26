# Inbox UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`chat`](../../../src/main/java/com/serhat/secondhand/chat/README.md)
> - **Backend Module:** [`notification`](../../../src/main/java/com/serhat/secondhand/notification/README.md)
> - **Architecture Deep Dive:** [`docs/websocket-stomp-and-chat-architecture.md`](../../../docs/websocket-stomp-and-chat-architecture.md)
> - **Architecture Deep Dive:** [`docs/notification-feed-and-broadcast-architecture.md`](../../../docs/notification-feed-and-broadcast-architecture.md)

One page for e-mails, notifications and chat.

## 1. Route Map

| Path | Page | Access |
|---|---|---|
| `/inbox` | `InboxPage` | Protected |

`/emails`, `/notifications` and `/chat` redirect here with the matching `?tab=`; `/chat?room={id}` keeps the room.

## 2. Module Rules
- **Tab in the URL:** `normalizeInboxTab` accepts `emails`, `notifications` and `chat`; anything else opens `emails`. The page mounts only the active panel (`EmailsPage`, `InboxNotificationsPanel`, `ChatPage`).
- **Navigation and badges** are in the header menu (the inbox menu of `HeaderAuthActions`), fed by `useBadgeCounts`. The module has no queries of its own.
