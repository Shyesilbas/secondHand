import { useTranslation } from 'react-i18next';
import { useCallback, useEffect, useState, lazy, Suspense } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { AI_AGENT_MODE_ENABLED } from '../config/agentConfig.js';
import { MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { ROUTES } from '../../common/constants/routes.js';
import { useAuraChat } from '../hooks/useAuraChat.js';
import { createChatMessage, sendAuraRequest } from '../utils/auraChatUtils.js';
import { buildAuraWidgetUiContext } from '../utils/auraWidgetContext.js';

import AuraSuggestedListingChips from './AuraSuggestedListingChips.jsx';
import AuraMessageContent from './AuraMessageContent.jsx';
import { cacheService } from '../../common/services/cacheService.js';
import { inputNormal } from '../../common/components/forms/inputStyles.js';
import { buttonClasses } from '../../common/components/ui/Button.jsx';

const PremiumUpgradeModal = lazy(() => import('@/common/components/ui/PremiumUpgradeModal'));
// The full-page chat replaces the widget; a separate component keeps hook order stable across routes.
const AuraChatWidget = () => {
  const location = useLocation();
  if (location.pathname === ROUTES.AURA_CHAT) return null;
  return <AuraChatWidgetPanel />;
};

const AuraChatWidgetPanel = () => {
  const { t } = useTranslation();
  const { user, isAuthenticated } = useAuthState();
  const navigate = useNavigate();
  const userId = user?.id ?? null;
  const [isOpen, setIsOpen] = useState(false);
  const [agentMode, setAgentMode] = useState(AI_AGENT_MODE_ENABLED);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [upgradeHint, setUpgradeHint] = useState('');
  const buildPayload = (text) => ({
    message: text,
    context: undefined,
    agentMode,
    uiContext: buildAuraWidgetUiContext(),
  });
  const sendApi = (payload) =>
    sendAuraRequest({
      payload,
      agentMode,
      fallbackToChat: false,
      onLimitExceeded: () => {
        setShowUpgradeModal(true);
        setUpgradeHint(t('aura_daily_limit_exceeded', 'Günlük Aura AI limitinize ulaştınız.'));
      },
    });
  const {
    storageKey,
    messages,
    setMessages,
    messagesRef,
    input,
    setInput,
    isSending,
    listRef,
    scrollToBottom,
    sendMessage,
    onKeyDown,
  } = useAuraChat({
    userId,
    isAuthenticated,
    initialMessages: [],
    withTyping: true,
    buildPayload,
    sendApi,
    echoUserMessageWhenUnauthed: true,
    persistMessagesSurface: 'widget',
  });

  useEffect(() => {
    if (!isOpen) return;
    queueMicrotask(scrollToBottom);
  }, [isOpen, messages.length, scrollToBottom]);
  const ensureGreeting = useCallback(() => {
    const started = cacheService.get(storageKey) === '1';
    if (started) return;
    if (!isAuthenticated || userId == null) {
      setMessages((prev) => [
        ...prev,
        {
          id: `aura-auth-${Date.now()}`,
          role: 'assistant',
          content: t(
            'aura_login_greeting',
            'Merhaba, ben Aura. Sohbet edebilmemiz için giriş yapman gerekiyor; hesabınla sana özel öneriler sunabilirim.',
          ),
          createdAt: Date.now(),
        },
      ]);
      cacheService.set(storageKey, '1');
      return;
    }
    const randomIdx = Math.floor(Math.random() * 6) + 1;
    const answer = t(`aura_greeting_${randomIdx}`);
    const hasUserMessage = messagesRef.current.some((m) => m.role === 'user');
    if (!hasUserMessage) {
      setMessages((prev) => [
        ...prev,
        createChatMessage({
          role: 'assistant',
          content: answer,
        }),
      ]);
    }
    cacheService.set(storageKey, '1');
  }, [isAuthenticated, messagesRef, setMessages, storageKey, userId, t]);
  useEffect(() => {
    if (!isOpen) return;
    if (messages.length > 0) return;
    ensureGreeting();
  }, [ensureGreeting, isOpen, messages.length]);
  // Listing pages keep a purchase bar at the screen edge on mobile; sit above it instead of covering its buttons.
  const overPurchaseBar = /^\/listings\/(?!prefilter|create)[^/]+$/.test(location.pathname);
  return (
    <div className={`fixed right-5 z-modal ${overPurchaseBar ? 'bottom-24 lg:bottom-5' : 'bottom-5'}`}>
      <div
        className={`absolute bottom-16 right-0 origin-bottom-right transition duration-150 ease-out ${isOpen ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 translate-y-4 pointer-events-none'}`}
      >
        <div className="w-96 max-w-[calc(100vw-1.5rem)] h-[min(580px,calc(100vh-6rem))] rounded-md border border-border bg-background-primary shadow-md overflow-hidden flex flex-col">
          {/* Header */}
          <div className="shrink-0 flex items-center justify-between gap-2 px-4 py-3.5 border-b border-border-light">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                const uiContext = buildAuraWidgetUiContext();
                navigate(ROUTES.AURA_CHAT, {
                  state: uiContext?.listingId ? { listingId: uiContext.listingId } : undefined,
                });
              }}
              className="flex items-center gap-3 min-w-0 text-left group"
            >
              <Sparkles className="h-5 w-5 shrink-0 text-accent-teal" strokeWidth={1.5} aria-hidden />
              <div className="leading-tight min-w-0">
                <div className="text-sm font-semibold text-text-primary truncate group-hover:underline">
                  {t('aura')}
                </div>
                <div className="text-sm text-text-tertiary truncate">{t('your_marketplace_assistant')}</div>
              </div>
            </button>
            <div className="flex items-center gap-1.5 shrink-0">
              {AI_AGENT_MODE_ENABLED ? (
                <button
                  type="button"
                  role="switch"
                  aria-checked={agentMode}
                  onClick={() => setAgentMode((v) => !v)}
                  className={`rounded-sm px-2.5 py-1 text-xs font-semibold transition ${agentMode ? 'bg-accent-teal-50 text-accent-teal-800' : 'text-text-tertiary hover:text-text-primary'}`}
                >
                  {t('agent', 'Agent')}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-full p-2 text-text-tertiary transition-colors hover:bg-background-tertiary hover:text-text-primary"
                aria-label={t('close')}
              >
                <X className="w-4 h-4" strokeWidth={1.5} aria-hidden />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 min-h-0 flex flex-col">
            <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              {messages.map((m) => {
                const isUser = m.role === 'user';
                // Own messages are bubbles; Aura's answers sit directly on the panel so listings and gauges need no box in a box.
                return (
                  <div key={m.id} className={isUser ? 'flex justify-end' : ''}>
                    <div
                      className={
                        isUser
                          ? 'max-w-[85%] rounded-md rounded-br-sm bg-primary px-3.5 py-2.5 text-text-inverse'
                          : 'text-text-primary'
                      }
                    >
                      {m.typing ? (
                        <div
                          className="flex items-center gap-1.5 py-1"
                          role="status"
                          aria-label={t('aura_typing', 'Aura yazıyor')}
                        >
                          {[0, 150, 300].map((delay) => (
                            <span
                              key={delay}
                              className="h-1.5 w-1.5 animate-pulse rounded-full bg-text-muted"
                              style={{ animationDelay: `${delay}ms` }}
                            />
                          ))}
                        </div>
                      ) : (
                        <>
                          <AuraMessageContent content={m.content} isUser={isUser} />
                          <AuraSuggestedListingChips listings={m.meta?.suggestedListings} />
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="shrink-0 border-t border-border-light bg-background-primary p-3">
              <div className="flex items-end gap-2">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={onKeyDown}
                  placeholder={t('write_to_aura_enter_to_send')}
                  className={`resize-none ${inputNormal}`}
                  rows={2}
                />
                <button
                  type="button"
                  onClick={() => sendMessage()}
                  disabled={isSending || !input.trim()}
                  className={`${buttonClasses()} w-11`}
                  aria-label={t('send')}
                >
                  <Send className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className={`${buttonClasses()} relative w-14`}
        aria-label={isOpen ? t('aura_chat_close', 'Aura sohbetini kapat') : t('aura_chat_open', 'Aura sohbetini aç')}
        aria-expanded={isOpen}
      >
        {isOpen ? (
          <X className="w-6 h-6 relative z-10" strokeWidth={1.5} />
        ) : (
          <MessageCircle className="w-6 h-6 relative z-10" strokeWidth={1.5} />
        )}
      </button>

      {showUpgradeModal && (
        <Suspense fallback={null}>
          <PremiumUpgradeModal
            isOpen={showUpgradeModal}
            onClose={() => setShowUpgradeModal(false)}
            featureHint={upgradeHint}
          />
        </Suspense>
      )}
    </div>
  );
};
export default AuraChatWidget;
