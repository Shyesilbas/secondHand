import { Fragment, memo, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Flag, MessageCircle, ShieldAlert, Trash2 } from 'lucide-react';
import { dayKey, formatLongDate, formatTime } from '../../common/utils/dateFormat.js';
import { DAY_MS, MINUTE_MS } from '../../common/constants/time.js';
import { sameChatId } from '../chatIdUtils.js';
import { InChatOfferCard } from './InChatOfferCard.jsx';
import { EmptyState, IconButton, LoadingIndicator, Skeleton } from '../../common/components/ui/index.js';

// Messages of one sender within this gap read as one block and share a time.
const GROUP_GAP_MS = 5 * MINUTE_MS;
const BUBBLE_WIDTH = 'max-w-[80%] sm:max-w-md';

const isSameGroup = (a, b) =>
  Boolean(a && b) &&
  sameChatId(a.senderId, b.senderId) &&
  dayKey(a.createdAt) === dayKey(b.createdAt) &&
  Math.abs(new Date(b.createdAt) - new Date(a.createdAt)) < GROUP_GAP_MS;

const DaySeparator = ({ date }) => {
  const { t } = useTranslation();
  const key = dayKey(date);
  let label = formatLongDate(date);
  if (key === dayKey(new Date())) label = t('today', 'Bugün');
  else if (key === dayKey(new Date(Date.now() - DAY_MS))) label = t('yesterday', 'Dün');
  return <p className="py-3 text-center text-sm text-text-tertiary">{label}</p>;
};

/** Shown next to the bubble on hover or focus; touch screens have no hover, so there it stays visible. */
const MessageAction = ({ icon, label, danger = false, onClick }) => (
  <IconButton
    icon={icon}
    label={label}
    title={label}
    size="sm"
    variant={danger ? 'danger' : 'ghost'}
    onClick={onClick}
    className="opacity-0 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-60"
  />
);

const RemovedMessage = ({ icon: Icon, children }) => (
  <p
    className={`flex items-start gap-2 rounded-lg border border-border-light px-4 py-2.5 text-sm text-text-tertiary ${BUBBLE_WIDTH}`}
  >
    <Icon className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
    {children}
  </p>
);

const Message = memo(({ message, isOwn, isLastOfGroup, onDeleteMessage, onReportMessage, currentUserId }) => {
  const { t } = useTranslation();
  const isOffer = message.messageType === 'OFFER';

  let body;
  if (message.removedByModeration) {
    body = (
      <RemovedMessage icon={ShieldAlert}>
        {t('message_removed_by_moderation', 'Bu mesaj topluluk kuralları ihlali nedeniyle sistem tarafından silindi.')}
      </RemovedMessage>
    );
  } else if (message.deletedBySender) {
    body = (
      <RemovedMessage icon={Trash2}>
        {t('message_deleted_by_sender', 'Bu mesaj gönderen tarafından silindi.')}
      </RemovedMessage>
    );
  } else if (isOffer) {
    body = <InChatOfferCard message={message} currentUserId={currentUserId} />;
  } else {
    body = (
      <p
        className={`whitespace-pre-wrap break-words rounded-lg px-4 py-2.5 text-sm leading-relaxed ${BUBBLE_WIDTH} ${
          isOwn ? 'bg-primary text-text-inverse' : 'bg-background-tertiary text-text-primary'
        } ${isLastOfGroup ? (isOwn ? 'rounded-br-sm' : 'rounded-bl-sm') : ''}`}
      >
        {message.content}
      </p>
    );
  }

  // The text of a message its sender deleted stays on the server for moderation, so it can still be reported.
  const canReport = !isOwn && onReportMessage && !isOffer && !message.removedByModeration;
  const canDelete = isOwn && onDeleteMessage && !isOffer && !message.removedByModeration && !message.deletedBySender;

  return (
    <div className={`group flex flex-col ${isOwn ? 'items-end' : 'items-start'} ${isLastOfGroup ? 'mb-4' : 'mb-1'}`}>
      <div className={`flex w-full items-center gap-1 ${isOwn ? 'flex-row-reverse' : ''}`}>
        {body}
        {canReport && (
          <MessageAction
            icon={Flag}
            label={t('report_message', 'Mesajı şikayet et')}
            onClick={() => onReportMessage(message)}
          />
        )}
        {canDelete && (
          <MessageAction
            icon={Trash2}
            danger
            label={t('delete_message', 'Mesajı sil')}
            onClick={() => onDeleteMessage(message.id)}
          />
        )}
      </div>
      {isLastOfGroup && (
        <time dateTime={message.createdAt || undefined} className="mt-1 px-1 text-sm tabular-nums text-text-tertiary">
          {formatTime(message.createdAt)}
        </time>
      )}
    </div>
  );
});
Message.displayName = 'Message';

const MessageList = memo(
  ({
    messages,
    isLoadingMessages,
    messagesEndRef,
    messagesContainerRef,
    user,
    onDeleteMessage,
    onReportMessage,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  }) => {
    const { t } = useTranslation();
    const prevScrollHeightRef = useRef(0);
    const prevScrollTopRef = useRef(0);

    const handleScroll = () => {
      if (!messagesContainerRef.current) return;
      const { scrollTop } = messagesContainerRef.current;
      prevScrollTopRef.current = scrollTop;

      if (scrollTop === 0 && hasNextPage && !isFetchingNextPage) {
        fetchNextPage?.();
      }
    };

    // Older messages are added above, so keep the message the reader was on in place.
    useLayoutEffect(() => {
      const container = messagesContainerRef.current;
      if (!container) return;

      const currentScrollHeight = container.scrollHeight;
      if (
        prevScrollHeightRef.current > 0 &&
        prevScrollHeightRef.current < currentScrollHeight &&
        prevScrollTopRef.current === 0
      ) {
        container.scrollTop = currentScrollHeight - prevScrollHeightRef.current;
      }

      prevScrollHeightRef.current = currentScrollHeight;
    }, [messages, isFetchingNextPage, messagesContainerRef]);

    let content;
    if (isLoadingMessages) {
      content = (
        <div className="space-y-3" aria-busy="true" aria-label={t('loading_messages', 'Mesajlar yükleniyor')}>
          <Skeleton className="h-10 w-2/3 rounded-lg" />
          <Skeleton className="ml-auto h-10 w-1/2 rounded-lg" />
          <Skeleton className="h-10 w-3/5 rounded-lg" />
        </div>
      );
    } else if (messages.length === 0) {
      content = (
        <div className="flex h-full items-center justify-center">
          <EmptyState
            icon={MessageCircle}
            size="compact"
            title={t('no_messages_yet', 'Henüz mesaj yok')}
            description={t('send_the_first_message', 'İlk mesajı gönder!')}
          />
        </div>
      );
    } else {
      content = messages.map((message, index) => (
        <Fragment key={message.id}>
          {dayKey(message.createdAt) !== dayKey(messages[index - 1]?.createdAt) && (
            <DaySeparator date={message.createdAt} />
          )}
          <Message
            message={message}
            isOwn={sameChatId(message.senderId, user?.id)}
            isLastOfGroup={!isSameGroup(message, messages[index + 1])}
            currentUserId={user?.id}
            onDeleteMessage={onDeleteMessage}
            onReportMessage={onReportMessage}
          />
        </Fragment>
      ));
    }

    return (
      <div
        ref={messagesContainerRef}
        onScroll={handleScroll}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6"
      >
        {isFetchingNextPage && <LoadingIndicator />}
        {content}
        <div ref={messagesEndRef} />
      </div>
    );
  },
);
MessageList.displayName = 'MessageList';
export default MessageList;
