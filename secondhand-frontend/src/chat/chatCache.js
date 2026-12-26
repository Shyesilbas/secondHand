import { sameChatId } from './chatIdUtils.js';

/** Pure updaters for the infinite-query caches of chat messages (newest page first, newest message first) and rooms. */

const mapPages = (data, mapContent) =>
  data?.pages
    ? { ...data, pages: data.pages.map((page) => ({ ...page, content: mapContent(page?.content ?? []) })) }
    : data;

/** Page contents joined, first copy kept: a new row shifts the server pages, so the same row can come back twice. */
const uniqueRows = (data) => {
  const seen = new Set();
  return (data?.pages ?? [])
    .flatMap((page) => page?.content ?? [])
    .filter((row) => {
      const id = String(row.id);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
};

export const toChatRooms = uniqueRows;

/** Messages oldest first, as the window shows them. */
export const toChronologicalMessages = (data) => uniqueRows(data).reverse();

export const addMessage = (data, message) => {
  if (!data?.pages?.length) return data;
  if (data.pages.some((page) => page?.content?.some((existing) => sameChatId(existing.id, message.id)))) return data;
  const [firstPage, ...rest] = data.pages;
  return { ...data, pages: [{ ...firstPage, content: [message, ...(firstPage?.content ?? [])] }, ...rest] };
};

/** The server keeps a tombstone for a deleted message, so the row stays with its content removed. */
export const markMessageDeleted = (data, messageId) =>
  mapPages(data, (content) =>
    content.map((message) =>
      sameChatId(message.id, messageId) ? { ...message, content: null, deletedBySender: true } : message,
    ),
  );

export const patchRoom = (data, roomId, changes) =>
  mapPages(data, (content) => content.map((room) => (sameChatId(room.id, roomId) ? { ...room, ...changes } : room)));
