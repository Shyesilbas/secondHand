import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, X } from 'lucide-react';
import Alert from '../../common/components/ui/Alert.jsx';
import ErrorState from '../../common/components/ui/ErrorState.jsx';
import Skeleton from '../../common/components/ui/Skeleton.jsx';
import { FieldLabel } from '../../common/components/forms/FormPrimitives.jsx';
import { inputNormal } from '../../common/components/forms/inputStyles.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { useAuraMemory, useUpdateAuraMemory } from '../hooks/useAuraMemory.js';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus';
const CURRENCIES = ['TRY', 'USD', 'EUR'];
// Limits of UserMemoryDto.
const LIMITS = { NAME: 60, INTEREST: 60, INTERESTS: 20, NOTES: 500 };

const toAmount = (value) => (value === '' ? null : Number(value));

/** Saved words as removable chips; the add button turns into a field in place. */
const ChipEditor = ({ label, items, addLabel, placeholder, maxItems, onChange }) => {
  const { t } = useTranslation();
  const labelId = useId();
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');

  const commit = () => {
    const value = text.trim();
    setText('');
    setAdding(false);
    if (value && !items.includes(value)) onChange([...items, value]);
  };

  const onKeyDown = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commit();
    } else if (event.key === 'Escape') {
      // Closes the field, not the dialog around it.
      event.stopPropagation();
      event.nativeEvent.stopImmediatePropagation();
      setText('');
      setAdding(false);
    }
  };

  return (
    <div role="group" aria-labelledby={labelId}>
      <FieldLabel as="span" id={labelId}>
        {label}
      </FieldLabel>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <span
            key={item}
            className="inline-flex h-10 min-w-0 max-w-full items-center rounded-full bg-background-tertiary pl-4 text-sm font-medium text-text-primary"
          >
            <span className="truncate">{item}</span>
            <button
              type="button"
              onClick={() => onChange(items.filter((i) => i !== item))}
              aria-label={t('remove_interest_item', '{{item}} kaldır', { item })}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-text-tertiary hover:text-text-primary ${FOCUS}`}
            >
              <X className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            </button>
          </span>
        ))}
        {adding ? (
          <input
            autoFocus
            value={text}
            maxLength={LIMITS.INTEREST}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            onBlur={commit}
            placeholder={placeholder}
            aria-label={addLabel}
            className={`h-10 w-44 rounded-full border border-border bg-background-primary px-4 text-sm text-text-primary placeholder:text-text-muted ${FOCUS}`}
          />
        ) : (
          items.length < maxItems && (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className={`inline-flex h-10 items-center gap-1.5 rounded-full border border-dashed border-border-dark px-4 text-sm font-semibold text-text-secondary hover:bg-background-secondary hover:text-text-primary ${FOCUS}`}
            >
              <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              {addLabel}
            </button>
          )
        )}
      </div>
    </div>
  );
};

const MemoryForm = ({ memory }) => {
  const { t } = useTranslation();
  const id = useId();
  const update = useUpdateAuraMemory();
  const profile = memory?.secondHandProfile;
  const [draft, setDraft] = useState({
    userName: memory?.userName || '',
    preferredTone: memory?.preferredTone || 'Friendly',
    interests: memory?.permanentInterests || [],
    brands: profile?.brands || [],
    min: profile?.budget?.min ?? '',
    max: profile?.budget?.max ?? '',
    currency: profile?.budget?.currency || 'TRY',
    userNotes: memory?.userNotes || '',
  });

  const save = (next) =>
    update.mutate({
      userName: next.userName,
      preferredTone: next.preferredTone,
      permanentInterests: next.interests,
      userNotes: next.userNotes,
      secondHandProfile: {
        categories: profile?.categories || [],
        brands: next.brands,
        budget: { min: toAmount(next.min), max: toAmount(next.max), currency: next.currency },
      },
    });
  const change = (field) => (e) => setDraft((prev) => ({ ...prev, [field]: e.target.value }));
  const changeAndSave = (field, value) => {
    const next = { ...draft, [field]: value };
    setDraft(next);
    save(next);
  };
  const saveOnBlur = () => save(draft);

  return (
    <div className="space-y-6 text-left">
      {update.isError && (
        <Alert
          type="error"
          message={getErrorMessage(
            update.error,
            t('aura_memory_save_failed', 'Değişiklik kaydedilemedi. Lütfen tekrar dene.'),
          )}
        />
      )}

      <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor={`${id}-name`}>{t('how_to_address_you', 'Sana nasıl hitap etsin?')}</FieldLabel>
          <input
            id={`${id}-name`}
            type="text"
            maxLength={LIMITS.NAME}
            value={draft.userName}
            onChange={change('userName')}
            onBlur={saveOnBlur}
            placeholder={t('name_placeholder', 'İsim')}
            className={inputNormal}
          />
        </div>
        <div>
          <FieldLabel htmlFor={`${id}-tone`}>{t('conversation_tone', 'Konuşma tonu')}</FieldLabel>
          <select
            id={`${id}-tone`}
            value={draft.preferredTone}
            onChange={(e) => changeAndSave('preferredTone', e.target.value)}
            className={inputNormal}
          >
            <option value="Friendly">{t('tone_friendly', 'Samimi / Dostça')}</option>
            <option value="Formal">{t('tone_formal', 'Resmi')}</option>
            <option value="Casual">{t('tone_casual', 'Günlük / Rahat')}</option>
            <option value="Serious">{t('tone_serious', 'Ciddi')}</option>
          </select>
        </div>
      </div>

      <ChipEditor
        label={t('interests_label', 'İlgi alanların')}
        items={draft.interests}
        maxItems={LIMITS.INTERESTS}
        addLabel={t('add_interest', 'İlgi alanı ekle')}
        placeholder={t('add_interest_placeholder', 'Örneğin: Bisiklet')}
        onChange={(interests) => changeAndSave('interests', interests)}
      />
      <ChipEditor
        label={t('preferred_brands', 'Sevdiğin markalar')}
        items={draft.brands}
        maxItems={LIMITS.INTERESTS}
        addLabel={t('add_brand', 'Marka ekle')}
        placeholder={t('add_brand_placeholder', 'Örneğin: Apple')}
        onChange={(brands) => changeAndSave('brands', brands)}
      />

      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold text-text-primary">{t('budget_preference', 'Bütçen')}</legend>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          <label>
            <span className="mb-1 block text-sm text-text-tertiary">{t('budget_min', 'En az')}</span>
            <input
              type="number"
              min="0"
              inputMode="numeric"
              value={draft.min}
              onChange={change('min')}
              onBlur={saveOnBlur}
              className={inputNormal}
            />
          </label>
          <label>
            <span className="mb-1 block text-sm text-text-tertiary">{t('budget_max', 'En çok')}</span>
            <input
              type="number"
              min="0"
              inputMode="numeric"
              value={draft.max}
              onChange={change('max')}
              onBlur={saveOnBlur}
              className={inputNormal}
            />
          </label>
          <label className="col-span-2 sm:col-span-1">
            <span className="mb-1 block text-sm text-text-tertiary">{t('currency', 'Para Birimi')}</span>
            <select
              value={draft.currency}
              onChange={(e) => changeAndSave('currency', e.target.value)}
              className={inputNormal}
            >
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </label>
        </div>
      </fieldset>

      <div>
        <FieldLabel htmlFor={`${id}-notes`}>{t('auras_special_notes', 'Bilmesini istediklerin')}</FieldLabel>
        <textarea
          id={`${id}-notes`}
          rows={3}
          maxLength={LIMITS.NOTES}
          value={draft.userNotes}
          onChange={change('userNotes')}
          onBlur={saveOnBlur}
          placeholder={t('special_notes_placeholder', 'Örneğin: Elden teslimi tercih ediyorum.')}
          className={`${inputNormal} resize-none`}
        />
      </div>

      <p role="status" className="h-5 text-sm text-text-tertiary">
        {update.isPending
          ? t('saving', 'Kaydediliyor...')
          : update.isSuccess
            ? t('aura_memory_saved', 'Kaydedildi')
            : ''}
      </p>
    </div>
  );
};

export default function AuraMemoryProfileHub() {
  const { t } = useTranslation();
  // Aura adds to the memory while chatting, so the form starts from a fresh answer and not from the cache.
  const { data: memory, isError, isFetchedAfterMount, refetch } = useAuraMemory({ refetchOnMount: 'always' });

  if (!isFetchedAfterMount) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label={t('loading_ai_memory', 'Aura hafızası yükleniyor...')}>
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }
  if (isError && !memory) {
    return (
      <ErrorState size="compact" title={t('aura_memory_load_failed', 'Aura hafızası yüklenemedi')} onRetry={refetch} />
    );
  }
  return <MemoryForm memory={memory} />;
}
