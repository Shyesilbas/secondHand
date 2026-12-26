import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowUp,
  BrainCircuit,
  Check,
  ChevronRight,
  Copy,
  MessageSquare,
  Plus,
  Search,
  ShieldCheck,
  Tag,
  Trash2,
  TrendingDown,
  Wand2,
  X,
} from 'lucide-react';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { AI_AGENT_MODE_ENABLED } from '../config/agentConfig.js';
import { aiChatService } from '../services/aiChatService.js';
import { useAuraChat } from '../hooks/useAuraChat.js';
import {
  clearAllAuraPersistedMessages,
  createChatMessage,
  getApiErrorMessage,
  sendAuraRequest,
} from '../utils/auraChatUtils.js';
import AuraSuggestedListingChips from '../components/AuraSuggestedListingChips.jsx';
import AuraMessageContent from '../components/AuraMessageContent.jsx';
import AuraMemoryProfileHub from '../components/AuraMemoryProfileHub.jsx';
import { useAuraMemory } from '../hooks/useAuraMemory.js';
import { buildAuraListingSessionContext } from '../utils/auraListingContext.js';
import { useListingData } from '../../listing/hooks/useListingData.js';
import { usePlan } from '../../common/hooks/usePlan.js';
import PremiumUpgradeModal from '@/common/components/ui/PremiumUpgradeModal';
import Button, { buttonClasses } from '@/common/components/ui/Button';
import Modal from '@/common/components/ui/Modal';
import { cacheService } from '../../common/services/cacheService.js';
import { ROUTES } from '../../common/constants/routes.js';
import { fitCloudinaryUrl } from '../../common/utils/imageOptimizer.js';
import { formatListingPrice } from '../../common/formatters.js';

// Older builds persisted a greeting with this id; it is no longer part of the conversation.
const LEGACY_WELCOME_ID = 'aura-welcome';
const TEXTAREA_MAX_HEIGHT = 160;

const ICON_BUTTON =
  'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-text-secondary transition-colors duration-150 hover:bg-background-tertiary hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus disabled:cursor-not-allowed disabled:opacity-50';

const buildGeneralPrompts = (t) => [
  {
    id: 'search',
    icon: Search,
    label: t('aura_prompt_general_search', 'Bütçeme uygun ilan bul'),
    message: t(
      'aura_prompt_general_search_msg',
      'Bütçeme ve kriterlerime en uygun ikinci el ilanları bulmama yardımcı olur musun?',
    ),
  },
  {
    id: 'price',
    icon: TrendingDown,
    label: t('aura_prompt_general_price', 'Bir ürünün fiyatı uygun mu?'),
    message: t(
      'aura_prompt_general_price_msg',
      'İkinci el piyasasında fiyat analizi nasıl yapılır? Bir ürünün gerçek piyasa değerini ve fırsat olup olmadığını nasıl belirleyebilirim?',
    ),
  },
  {
    id: 'offer',
    icon: MessageSquare,
    label: t('aura_prompt_general_offer', 'Teklif mesajı nasıl yazılır?'),
    message: t(
      'aura_prompt_general_offer_msg',
      'Bir ilana teklif verirken satıcıyı ikna edecek, piyasaya uygun ve saygılı bir pazarlık mesajı taslağı hazırlar mısın?',
    ),
  },
  {
    id: 'safety',
    icon: ShieldCheck,
    label: t('aura_prompt_general_safety', 'Güvenli ödeme nasıl çalışır?'),
    message: t(
      'aura_prompt_general_safety_msg',
      'İkinci el alışverişte dolandırıcılıktan korunmak için nelere dikkat etmeliyim? Güvenli ödeme havuzu (Escrow) sistemi nasıl çalışır?',
    ),
  },
];

const buildListingPrompts = (t, listing) => [
  {
    id: 'price',
    icon: TrendingDown,
    label: t('aura_prompt_price', 'Fiyatı piyasaya göre değerlendir'),
    message: t(
      'aura_prompt_listing_price_msg',
      'Bu ürünün ({{title}}) fiyatı piyasa ortalamasına göre fırsat mı? Fiyat analizi yapabilir misin?',
      { title: listing?.title || t('listing', 'İlan') },
    ),
  },
  {
    id: 'offer',
    icon: MessageSquare,
    label: t('aura_prompt_offer', 'Pazarlık mesajı yaz'),
    message: t(
      'aura_prompt_listing_offer_msg',
      'Bu ürün için satıcıyı ikna edecek nazik ve piyasaya uygun bir pazarlık mesajı taslağı oluşturur musun?',
    ),
  },
  {
    id: 'safety',
    icon: ShieldCheck,
    label: t('aura_prompt_safety', 'Güvenli alışveriş adımları'),
    message: t(
      'aura_prompt_listing_safety_msg',
      'Bu satıcıdan alışveriş yaparken nelere dikkat etmeliyim ve güvenli ödeme havuzu süreci nasıl işler?',
    ),
  },
  {
    id: 'pros-cons',
    icon: Wand2,
    label: t('aura_prompt_pros_cons', 'Avantaj ve riskleri çıkar'),
    message: t(
      'aura_prompt_listing_pros_cons_msg',
      'Bu ürünün özellikleri ve açıklamasına göre öne çıkan avantajları ve olası riskleri nelerdir?',
    ),
  },
];

/** The listing the conversation is about: a row on small screens, a column beside the chat on wide ones. */
const ListingAside = ({ listing, onDetach }) => {
  const { t } = useTranslation();
  const location = [listing.district, listing.city].filter(Boolean).join(', ');
  return (
    <aside aria-label={t('aura_discussing_listing', 'Konuştuğun ilan')} className="shrink-0 lg:sticky lg:top-8 lg:w-72">
      <div className="flex items-center justify-between lg:mb-1">
        <h2 className="text-sm font-semibold text-text-tertiary">{t('aura_discussing_listing', 'Konuştuğun ilan')}</h2>
        <button
          type="button"
          onClick={onDetach}
          className={ICON_BUTTON}
          aria-label={t('aura_detach_listing', 'İlanı sohbetten çıkar')}
        >
          <X className="h-5 w-5" strokeWidth={1.5} aria-hidden />
        </button>
      </div>
      <Link
        to={ROUTES.LISTING_DETAIL(listing.id)}
        className="group flex items-center gap-4 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus lg:block"
      >
        <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-secondary-200 lg:aspect-square lg:h-auto lg:w-full">
          {listing.imageUrl ? (
            <img
              src={fitCloudinaryUrl(listing.imageUrl, { width: 640, height: 640 })}
              alt=""
              className="h-full w-full object-contain"
            />
          ) : (
            <Tag className="h-6 w-6 text-text-muted" strokeWidth={1.5} aria-hidden />
          )}
        </span>
        <span className="block min-w-0 lg:mt-4">
          <span className="block text-lg font-bold tabular-nums text-text-primary lg:text-2xl">
            {formatListingPrice(listing.campaignPrice ?? listing.price, listing.currency)}
          </span>
          <span className="line-clamp-2 text-base text-text-primary group-hover:underline">{listing.title}</span>
          {location && <span className="block truncate text-sm text-text-tertiary">{location}</span>}
        </span>
      </Link>
    </aside>
  );
};

const PromptList = ({ title, prompts, disabled, onPick }) => (
  <section>
    <h2 className="text-sm font-semibold text-text-tertiary">{title}</h2>
    <ul className="mt-1 divide-y divide-border-light">
      {prompts.map(({ id, icon: Icon, label, message }) => (
        <li key={id}>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onPick(message)}
            className="group flex min-h-14 w-full items-center gap-4 rounded text-left text-base font-medium text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Icon className="h-5 w-5 shrink-0 text-text-tertiary" strokeWidth={1.5} aria-hidden />
            <span className="min-w-0 flex-1 group-hover:underline">{label}</span>
            <ChevronRight className="h-5 w-5 shrink-0 text-text-tertiary" strokeWidth={1.5} aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  </section>
);

/** One line on what Aura knows about the user, with the way to change it. */
const MemoryLine = ({ onEdit }) => {
  const { t } = useTranslation();
  const { data: memory, isSuccess } = useAuraMemory();
  if (!isSuccess) return null;

  const budget = memory?.secondHandProfile?.budget;
  const known = [
    ...(memory?.permanentInterests || []),
    ...(memory?.secondHandProfile?.brands || []),
    budget?.max != null &&
      t('aura_memory_budget_max', {
        defaultValue: 'en çok {{amount}}',
        amount: formatListingPrice(Number(budget.max), budget.currency || 'TRY'),
      }),
  ].filter(Boolean);
  return (
    <p className="mt-9 border-t border-border-light pt-5 text-sm text-text-tertiary">
      {known.length > 0
        ? t('aura_memory_known', {
            defaultValue: 'Aura’nın senden hatırladıkları: {{items}}.',
            items: known.join(', '),
          })
        : t('aura_memory_unknown', 'İlgi alanlarını ve bütçeni eklersen Aura sana daha uygun ilanlar bulur.')}{' '}
      <button
        type="button"
        onClick={onEdit}
        className="rounded font-semibold text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
      >
        {known.length > 0 ? t('edit', 'Düzenle') : t('add', 'Ekle')}
      </button>
    </p>
  );
};

const AssistantMessage = ({ message, copied, onCopy }) => {
  const { t } = useTranslation();
  return (
    <div>
      <p className="mb-1.5 text-sm font-semibold text-text-tertiary">Aura</p>
      {message.typing ? (
        <p className="text-base text-text-tertiary">{t('aura_preparing_answer', 'Yanıt hazırlanıyor…')}</p>
      ) : (
        <>
          <div className="space-y-4">
            <AuraMessageContent content={message.content} size="base" />
            <AuraSuggestedListingChips listings={message.meta?.suggestedListings} tiles />
          </div>
          {message.content && (
            <button
              type="button"
              onClick={() => onCopy(message.id, message.content)}
              className="mt-1.5 inline-flex min-h-10 items-center gap-1.5 rounded text-sm font-medium text-text-tertiary transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              {copied ? (
                <Check className="h-4 w-4 text-status-success" strokeWidth={1.5} aria-hidden />
              ) : (
                <Copy className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              )}
              {copied ? t('copied', 'Kopyalandı') : t('copy', 'Kopyala')}
            </button>
          )}
        </>
      )}
    </div>
  );
};

const UserMessage = ({ message }) => (
  <div className="flex justify-end">
    <p className="max-w-[80%] whitespace-pre-wrap break-words rounded-xl rounded-br bg-secondary-200 px-4 py-3 text-base text-text-primary">
      {message.content}
    </p>
  </div>
);

export const AuraChatPage = () => {
  const { t } = useTranslation();
  const { user } = useAuthState();
  const location = useLocation();
  const userId = user?.id ?? null;

  const listingFromState = location?.state?.listing || null;
  const listingIdFromState = location?.state?.listingId || null;
  const { listing: fetchedListing } = useListingData(listingIdFromState, !listingFromState && !!listingIdFromState);
  const [detachedListingId, setDetachedListingId] = useState(null);
  const sourceListing = listingFromState || fetchedListing || null;
  const activeListing = sourceListing && sourceListing.id !== detachedListingId ? sourceListing : null;

  const { dailyAuraUsage, dailyAuraLimit, isPremium, isLoading: planLoading } = usePlan({ enabled: userId != null });
  const remainingQuestions = Math.max(0, dailyAuraLimit - dailyAuraUsage);
  const quotaKnown = userId != null && !planLoading;
  const quotaExhausted = quotaKnown && remainingQuestions === 0;

  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [showMemoryHub, setShowMemoryHub] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const textareaRef = useRef(null);

  const listingContext = useMemo(() => buildAuraListingSessionContext(activeListing), [activeListing]);

  const buildPayload = useMemo(
    () => (text) => ({
      message: text.trim(),
      context: listingContext || undefined,
      agentMode: AI_AGENT_MODE_ENABLED,
      uiContext: {
        currentPage: 'AuraChatPage',
        route: location.pathname,
        listingId: activeListing?.id ? String(activeListing.id) : undefined,
      },
    }),
    [activeListing?.id, listingContext, location.pathname],
  );

  const sendApi = useMemo(
    () => (payload) =>
      sendAuraRequest({
        payload,
        agentMode: AI_AGENT_MODE_ENABLED,
        onLimitExceeded: () => setShowUpgradeModal(true),
      }),
    [],
  );

  const {
    storageKey,
    messages,
    setMessages,
    input,
    setInput,
    isSending,
    setIsSending,
    listRef,
    sendMessage,
    onKeyDown,
  } = useAuraChat({
    userId,
    isAuthenticated: userId != null,
    initialMessages: [],
    withTyping: true,
    buildPayload,
    sendApi,
    persistMessagesSurface: 'page',
  });

  const conversation = useMemo(() => messages.filter((m) => m.id !== LEGACY_WELCOME_ID), [messages]);
  const started = conversation.length > 0;
  const prompts = useMemo(
    () => (activeListing ? buildListingPrompts(t, activeListing) : buildGeneralPrompts(t)),
    [t, activeListing],
  );
  const askedTexts = new Set(conversation.filter((m) => m.role === 'user').map((m) => m.content));
  const openPrompts = prompts.filter((prompt) => !askedTexts.has(prompt.message));

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, TEXTAREA_MAX_HEIGHT)}px`;
  }, [input, started]);

  // The first message moves the composer from the intro to the bottom bar; typing goes on there.
  const typedRef = useRef(false);
  useEffect(() => {
    if (started && typedRef.current) textareaRef.current?.focus();
  }, [started]);

  useEffect(() => {
    if (!copiedId) return undefined;
    const timer = setTimeout(() => setCopiedId(null), 2000);
    return () => clearTimeout(timer);
  }, [copiedId]);

  const copyToClipboard = (id, text) => {
    navigator.clipboard
      ?.writeText(text)
      .then(() => setCopiedId(id))
      .catch(() => {});
  };

  const send = (text) => sendMessage({ text });

  const resetConversation = () => {
    clearAllAuraPersistedMessages(userId);
    cacheService.remove(storageKey);
    setMessages([]);
  };

  const appendError = (error, fallback) => {
    setMessages((prev) => [
      ...prev,
      createChatMessage({ role: 'assistant', content: getApiErrorMessage(error, fallback) }),
    ]);
  };

  const handleNewChat = async () => {
    if (userId == null) return;
    setIsSending(true);
    try {
      await aiChatService.newChat();
      resetConversation();
    } catch (e) {
      appendError(e, t('aura_new_chat_failed', 'Yeni sohbet başlatılamadı.'));
    } finally {
      setIsSending(false);
    }
  };

  const handleClearHistory = async () => {
    setConfirmClear(false);
    if (userId == null) return;
    setIsSending(true);
    try {
      await aiChatService.deleteHistory();
      resetConversation();
    } catch (e) {
      appendError(e, t('aura_clear_failed', 'Sohbet geçmişi silinemedi.'));
    } finally {
      setIsSending(false);
    }
  };

  const composer = (
    <>
      {quotaExhausted && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-status-warning-border bg-status-warning-bg px-3 py-2 text-sm text-status-warning-text">
          <span>{t('aura_quota_exhausted', 'Bugünkü Aura hakkın doldu. Yarın yenilenir.')}</span>
          {!isPremium && (
            <button
              type="button"
              onClick={() => setShowUpgradeModal(true)}
              className="font-medium underline-offset-2 hover:underline"
            >
              {t('aura_upgrade_for_more', 'Daha fazla hak için Premium')}
            </button>
          )}
        </div>
      )}
      <div className="flex items-end gap-2 rounded-xl border border-border bg-background-primary py-1.5 pl-5 pr-1.5 transition-colors focus-within:border-border-focus focus-within:ring-1 focus-within:ring-border-focus">
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => {
            typedRef.current = true;
            setInput(e.target.value);
          }}
          onKeyDown={onKeyDown}
          rows={1}
          aria-label={t('aura_message_label', "Aura'ya mesaj")}
          placeholder={
            activeListing
              ? t('aura_listing_placeholder', 'Bu ilan hakkında bir soru sor')
              : t('aura_placeholder', "Aura'ya bir soru sor")
          }
          className="max-h-40 min-h-10 min-w-0 flex-1 resize-none bg-transparent py-2 text-base text-text-primary placeholder:text-text-tertiary focus:outline-none"
        />
        <button
          type="button"
          onClick={() => sendMessage()}
          disabled={isSending || !input.trim()}
          aria-label={t('send', 'Gönder')}
          className={`${buttonClasses('primary', 'md')} w-10 shrink-0 !px-0`}
        >
          <ArrowUp className="h-5 w-5" strokeWidth={1.5} aria-hidden />
        </button>
      </div>
      <div className="mt-2.5 flex flex-wrap justify-between gap-x-5 gap-y-0.5 text-sm text-text-tertiary">
        <span>{t('aura_disclaimer', 'Aura hata yapabilir. Ödemeden önce ilanı ve satıcıyı kontrol et.')}</span>
        {quotaKnown && (
          <span className="tabular-nums">
            {t('aura_quota_remaining', {
              defaultValue: 'Bugün {{remaining}}/{{limit}} soru hakkın kaldı',
              remaining: remainingQuestions,
              limit: dailyAuraLimit,
            })}
          </span>
        )}
      </div>
    </>
  );

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden bg-background-page text-text-primary">
      <header className="shrink-0 border-b border-border-light">
        <div className="mx-auto flex min-h-14 max-w-5xl items-center gap-2 px-4 sm:px-6">
          <h1 className="min-w-0 flex-1 text-lg font-bold text-text-primary">Aura</h1>
          <Button
            variant="ghost"
            size="md"
            onClick={() => setShowMemoryHub(true)}
            disabled={userId == null}
            aria-label={t('aura_memory', 'Hafıza')}
          >
            <BrainCircuit className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            <span className="hidden sm:inline">{t('aura_memory', 'Hafıza')}</span>
          </Button>
          {/* Clear and new chat only mean something once there is a conversation; hidden instead of greyed out. */}
          {started && (
            <>
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                disabled={isSending || userId == null}
                className={ICON_BUTTON}
                aria-label={t('aura_clear_history', 'Sohbet geçmişini temizle')}
              >
                <Trash2 className="h-5 w-5" strokeWidth={1.5} aria-hidden />
              </button>
              <Button variant="secondary" size="md" onClick={handleNewChat} disabled={isSending || userId == null}>
                <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                <span>{t('aura_new_chat', 'Yeni sohbet')}</span>
              </Button>
            </>
          )}
        </div>
      </header>

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto">
        <div
          className={`mx-auto flex flex-col gap-8 px-4 sm:px-6 ${activeListing ? 'max-w-5xl py-6 lg:flex-row-reverse lg:items-start lg:justify-between lg:gap-16 lg:py-8' : 'max-w-3xl py-8'}`}
        >
          {activeListing && (
            <ListingAside listing={activeListing} onDetach={() => setDetachedListingId(activeListing.id)} />
          )}

          <div className={`min-w-0 flex-1 ${activeListing ? 'lg:max-w-2xl' : ''}`}>
            {started ? (
              <div className="space-y-8">
                <div className="space-y-8" aria-live="polite">
                  {conversation.map((m) =>
                    m.role === 'user' ? (
                      <UserMessage key={m.id} message={m} />
                    ) : (
                      <AssistantMessage key={m.id} message={m} copied={copiedId === m.id} onCopy={copyToClipboard} />
                    ),
                  )}
                </div>
                {activeListing && !isSending && openPrompts.length > 0 && (
                  <PromptList
                    title={t('aura_listing_more_prompts', 'Bu ilan için sorabilirsin')}
                    prompts={openPrompts}
                    disabled={quotaExhausted}
                    onPick={send}
                  />
                )}
              </div>
            ) : (
              <div className={activeListing ? '' : 'sm:pt-10'}>
                <h2 className="text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">
                  {activeListing
                    ? t('aura_listing_intro_title', 'Bu ilan hakkında ne öğrenmek istersin?')
                    : t('aura_intro_title', 'Nasıl yardımcı olabilirim?')}
                </h2>
                <p className="mb-6 mt-2 text-base text-text-secondary">
                  {activeListing
                    ? t(
                        'aura_listing_intro_text',
                        'Fiyatı değerlendirir, satıcıya yazacağın teklifi hazırlar, dikkat etmen gerekenleri sıralarım.',
                      )
                    : t(
                        'aura_intro_text',
                        'İlan bulurum, fiyatı değerlendiririm, satıcıya yazacağın mesajı hazırlarım.',
                      )}
                </p>
                {composer}
                <div className="mt-10">
                  <PromptList
                    title={t('aura_start_here', 'Buradan başlayabilirsin')}
                    prompts={prompts}
                    disabled={isSending || quotaExhausted}
                    onPick={send}
                  />
                </div>
                {userId != null && <MemoryLine onEdit={() => setShowMemoryHub(true)} />}
              </div>
            )}
          </div>
        </div>
      </div>

      {started && (
        <div className="shrink-0 border-t border-border-light">
          <div className="mx-auto max-w-3xl px-4 py-4 sm:px-6">{composer}</div>
        </div>
      )}

      <PremiumUpgradeModal
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        featureHint={t('aura_daily_limit_exceeded', 'Günlük Aura AI limitinize ulaştınız.')}
      />

      <Modal
        isOpen={showMemoryHub}
        onClose={() => setShowMemoryHub(false)}
        title={t('aura_memory_title', 'Aura seni böyle tanıyor')}
        description={t('aura_memory_description', 'Cevaplarını buna göre verir. Değiştirdiklerin hemen kaydedilir.')}
        size="lg"
        footer={
          <Button variant="soft" onClick={() => setShowMemoryHub(false)}>
            {t('close', 'Kapat')}
          </Button>
        }
      >
        <AuraMemoryProfileHub />
      </Modal>

      <Modal
        isOpen={confirmClear}
        onClose={() => setConfirmClear(false)}
        title={t('aura_clear_history', 'Sohbet geçmişini temizle')}
        size="sm"
        footer={
          <>
            <Button variant="soft" onClick={() => setConfirmClear(false)}>
              {t('give_up', 'Vazgeç')}
            </Button>
            <Button variant="destructive" onClick={handleClearHistory}>
              {t('clear', 'Temizle')}
            </Button>
          </>
        }
      >
        <p className="text-base text-text-secondary">
          {t('aura_clear_history_confirm', 'Aura ile tüm sohbet geçmişin silinecek. Bu işlem geri alınamaz.')}
        </p>
      </Modal>
    </div>
  );
};

export default AuraChatPage;
