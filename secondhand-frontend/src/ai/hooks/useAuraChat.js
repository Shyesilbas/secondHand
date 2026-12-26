import { useTranslation } from 'react-i18next';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { aiChatService } from '../services/aiChatService.js';
import { createAuraChatId, createChatMessage, getApiErrorMessage } from '../utils/auraChatUtils.js';
import { cacheService } from '../../common/services/cacheService.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { STORAGE_KEYS } from '../../common/constants/storageKeys.js';

const MAX_PERSISTED_MESSAGES = 80;

function loadPersistedMessages(persistSurface, userId) {
  if (!persistSurface || userId == null) return null;
  try {
    const parsed = cacheService.get(STORAGE_KEYS.auraMessages(persistSurface, userId));
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return parsed.filter((m) => m && !m.typing).slice(-MAX_PERSISTED_MESSAGES);
  } catch {
    return null;
  }
}

export const useAuraChat = ({
  userId,
  isAuthenticated,
  initialMessages = [],
  withTyping = false,
  buildPayload = (text) => text,
  sendApi = null,
  echoUserMessageWhenUnauthed = false,
  /** 'widget' | 'page' — persists the last conversation on this device */
  persistMessagesSurface = null,
}) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [messages, setMessages] = useState(() => initialMessages);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);

  const listRef = useRef(null);
  const messagesRef = useRef(messages);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const storageKey = useMemo(() => STORAGE_KEYS.auraStarted(userId), [userId]);

  const persistFlushRef = useRef(0);

  useEffect(() => {
    persistFlushRef.current = 0;
  }, [userId]);

  useEffect(() => {
    if (!persistMessagesSurface || userId == null) return;
    const loaded = loadPersistedMessages(persistMessagesSurface, userId);
    if (loaded?.length) setMessages(loaded);
  }, [userId, persistMessagesSurface]);

  useEffect(() => {
    if (!persistMessagesSurface || userId == null) return;
    persistFlushRef.current += 1;
    if (persistFlushRef.current === 1) return;
    const toSave = messages.filter((m) => !m.typing).slice(-MAX_PERSISTED_MESSAGES);
    const handler = setTimeout(() => {
      try {
        cacheService.set(STORAGE_KEYS.auraMessages(persistMessagesSurface, userId), toSave);
      } catch {
        /* quota */
      }
    }, 1000);
    return () => clearTimeout(handler);
  }, [messages, persistMessagesSurface, userId]);

  const scrollToBottom = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, []);

  useEffect(() => {
    // Without messages the list shows the intro, which starts at its top.
    if (messages.length > 0) queueMicrotask(scrollToBottom);
  }, [messages.length, scrollToBottom]);

  const addTyping = useCallback(() => {
    const id = createAuraChatId('typing');
    setMessages((prev) => [
      ...prev,
      {
        id,
        role: 'assistant',
        content: '',
        typing: true,
        createdAt: Date.now(),
      },
    ]);
    return id;
  }, []);

  const removeTyping = useCallback((typingId) => {
    if (!typingId) {
      setMessages((prev) => prev.filter((m) => !m.typing));
      return;
    }
    setMessages((prev) => prev.filter((m) => m.id !== typingId));
  }, []);

  const replaceTypingWith = useCallback((typingId, content, meta) => {
    setMessages((prev) => {
      const idx = prev.findIndex((m) => m.id === typingId);
      const without = idx >= 0 ? prev.filter((_, i) => i !== idx) : prev;
      return [...without, createChatMessage({ role: 'assistant', content, meta })];
    });
  }, []);

  const appendAssistant = useCallback((content, meta) => {
    setMessages((prev) => [...prev, createChatMessage({ role: 'assistant', content, meta })]);
  }, []);

  const sendMessage = useCallback(
    async ({ text, includeUserMessage = true, includeTyping = withTyping } = {}) => {
      const baseText = text != null ? text : input;
      const trimmed = (baseText || '').trim();
      if (!trimmed || isSending) return;

      const authed = !!isAuthenticated && userId != null;
      if (!authed) {
        if (echoUserMessageWhenUnauthed && includeUserMessage) {
          setMessages((prev) => [...prev, createChatMessage({ role: 'user', content: trimmed })]);
        }
        setInput('');
        appendAssistant(t('aura_login_required', 'Aura ile sohbet etmek için giriş yapmalısın.'));
        return;
      }

      if (includeUserMessage) {
        setMessages((prev) => [...prev, createChatMessage({ role: 'user', content: trimmed })]);
      }
      setInput('');
      setIsSending(true);

      const typingId = includeTyping ? addTyping() : null;

      try {
        const payload = buildPayload(trimmed);
        const response = sendApi
          ? await sendApi(payload)
          : await aiChatService.chat(
              typeof payload === 'object' && payload != null
                ? { message: payload.message, context: payload.context }
                : { message: payload },
            );
        const answer =
          response?.answer ||
          response?.message ||
          (response?.success === false ? response?.error : null) ||
          t('aura_default_error_response', 'Üzgünüm, şu an bu soruya yanıt verilemedi. Lütfen tekrar deneyiniz.');
        const suggestedListings = Array.isArray(response?.suggestedListings) ? response.suggestedListings : undefined;
        const meta = {};
        if (suggestedListings?.length) meta.suggestedListings = suggestedListings;
        const hasMeta = Object.keys(meta).length > 0;

        if (typingId) {
          replaceTypingWith(typingId, answer, hasMeta ? meta : undefined);
        } else {
          appendAssistant(answer, hasMeta ? meta : undefined);
        }
      } catch (e) {
        if (typingId) {
          removeTyping(typingId);
        }
        const errorMessage = getApiErrorMessage(
          e,
          t('aura_message_send_failed', 'Mesajın gönderilemedi. Lütfen biraz sonra tekrar dene.'),
        );
        appendAssistant(errorMessage);
      } finally {
        setIsSending(false);
        // Every sent question may change the daily Aura usage shown from the membership status.
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.membership.statuses });
      }
    },
    [
      addTyping,
      appendAssistant,
      buildPayload,
      echoUserMessageWhenUnauthed,
      input,
      isAuthenticated,
      isSending,
      queryClient,
      removeTyping,
      replaceTypingWith,
      sendApi,
      t,
      userId,
      withTyping,
    ],
  );

  const onKeyDown = useCallback(
    (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    },
    [sendMessage],
  );

  return {
    storageKey,
    messages,
    setMessages,
    messagesRef,
    input,
    setInput,
    isSending,
    setIsSending,
    listRef,
    scrollToBottom,
    sendMessage,
    onKeyDown,
  };
};
