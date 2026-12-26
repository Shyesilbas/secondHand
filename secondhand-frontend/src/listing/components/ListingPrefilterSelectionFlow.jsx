import { useTranslation } from 'react-i18next';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Loader2, Pencil, Search } from 'lucide-react';
import { useEnums } from '../../common/hooks/useEnums.js';
import {
  createFormRegistry,
  getCreateFlowSelectorSteps,
  getPrefilterSelectors,
  isCreateSelectionComplete,
} from '../config/listingConfig.js';
import { getListingTypeOptions } from '../config/listingTypeMeta.js';
import { PREFILTER_CATEGORY_COPY, PREFILTER_STEP_TITLES, prefilterQuestion } from '../config/prefilterCopy.js';
import { ROUTES } from '../../common/constants/routes.js';
import { findVersion } from '../../vehicle/utils/vehicleCatalogUtils.js';
import PageContainer from '../../common/components/layout/PageContainer.jsx';
import Button from '../../common/components/ui/Button.jsx';
import { Chip } from '../../common/components/forms/FormPrimitives.jsx';
import PageHeader from '../../common/components/ui/PageHeader.jsx';
import { SearchPill } from '../../common/components/ui/PillControls.jsx';
import EmptyState from '../../common/components/ui/EmptyState.jsx';
import CategoryTiles from './prefilter/CategoryTiles.jsx';
import PrefilterOptions from './prefilter/PrefilterOptions.jsx';
import { isPrefilterValueFilled, optionId, optionLabel } from '../utils/prefilterSelection.js';

const SEARCH_THRESHOLD = 8;
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus';

const makeGetName =
  (enums) =>
  (enumKey, idOrValue, { upper = false } = {}) => {
    const list = enums?.[enumKey] || [];
    const found = list.find((x) => String(x?.id ?? x?.value ?? '') === String(idOrValue ?? ''));
    const name = found?.name || found?.label || '';
    return upper ? name.toUpperCase() : name;
  };

/** Visible selector steps for a category, given the answers so far. */
const buildSelectorSteps = (type, mode, selection, enums) => {
  if (!type) return [];
  const base = mode === 'create' ? getCreateFlowSelectorSteps(type) : getPrefilterSelectors(type);
  const ctx = { formData: selection, selection, enums, getName: makeGetName(enums) };
  return base.filter((s) => (typeof s.visibleWhen === 'function' ? Boolean(s.visibleWhen(ctx)) : true));
};

/** Electronics model names end in "8GB/256GB"-style specs; pre-fill RAM and storage from them. */
const deriveElectronicsSpecs = (next, enums, modelId) => {
  const model = (enums?.electronicModels || []).find((x) => String(x?.id ?? '') === String(modelId));
  const name = String(model?.name || '');
  if (!name.includes(' > ')) return;
  const spec = name
    .split(' > ')
    .map((p) => p.trim())
    .pop()
    ?.toLowerCase();
  if (!spec) return;
  const toGb = (part) => {
    const n = parseInt(part.replace('gb', '').replace('tb', '').trim(), 10);
    if (Number.isNaN(n)) return null;
    return part.includes('tb') ? n * 1024 : n;
  };
  if (spec.includes('/')) {
    const [ramPart, storagePart] = spec.split('/');
    const ram = parseInt(ramPart.replace('gb', '').trim(), 10);
    const storage = toGb(storagePart);
    if (!Number.isNaN(ram)) next.ram = ram;
    if (storage != null) next.storage = storage;
  } else if (spec.endsWith('gb') || spec.endsWith('tb')) {
    const storage = toGb(spec);
    if (storage != null) next.storage = storage;
  }
};

/** New answers after picking `value` for step `index`: later answers are cleared, derived fields filled. */
const applySelection = (prev, steps, index, key, value, enums) => {
  const next = { ...(prev || {}), [key]: value };
  for (let i = index + 1; i < steps.length; i += 1) {
    const k = steps[i]?.initialDataKey;
    if (k) next[k] = null;
  }
  if (key === 'vehicleVersionId' && value) {
    const version = findVersion(enums, value);
    if (version?.fuelType) next.fuelType = version.fuelType;
  }
  if (key === 'electronicModelId' && value) deriveElectronicsSpecs(next, enums, value);
  return next;
};

const stepTitle = (step) => PREFILTER_STEP_TITLES[step?.initialDataKey] || step?.title || '';

// `initialType` skips the category step; going back from the first question still leads to it.
const ListingPrefilterSelectionFlow = ({ mode = 'browse', initialType = null, onComplete, onCancel }) => {
  const { t, i18n } = useTranslation();
  const { enums } = useEnums();
  const isCreate = mode === 'create';
  const completedRef = useRef(false);
  const [selectedType, setSelectedType] = useState(initialType);
  const [selection, setSelection] = useState({});
  // 0 = category, n = selector step n
  const [stepIndex, setStepIndex] = useState(() =>
    buildSelectorSteps(initialType, mode, {}, enums).length > 0 ? 1 : 0,
  );
  const [optionFilter, setOptionFilter] = useState('');

  const categories = useMemo(() => {
    void i18n.language;
    return getListingTypeOptions().map((o) => {
      const val = o.value.toLowerCase();
      const transLabel = t(`category_${val}`);
      const transDesc = t(`category_${val}_desc`);
      return {
        ...o,
        label:
          transLabel && transLabel !== `category_${val}`
            ? transLabel
            : PREFILTER_CATEGORY_COPY[o.value]?.label || o.label,
        description:
          transDesc && transDesc !== `category_${val}_desc`
            ? transDesc
            : PREFILTER_CATEGORY_COPY[o.value]?.description || o.description,
      };
    });
  }, [t, i18n.language]);
  const selectorSteps = useMemo(
    () => buildSelectorSteps(selectedType, mode, selection, enums),
    [selectedType, mode, selection, enums],
  );
  const totalSteps = selectorSteps.length + 1;
  const selector = stepIndex > 0 ? selectorSteps[stepIndex - 1] : null;
  const isLastStep = stepIndex >= selectorSteps.length;

  const resolveOptions = useCallback(
    (step, state) => {
      if (!step) return [];
      if (typeof step.getOptions === 'function') return step.getOptions({ enums, selection: state || {} }) || [];
      return step.options || enums?.[step.enumKey] || [];
    },
    [enums],
  );

  const goToStep = useCallback((index) => {
    setStepIndex(index);
    setOptionFilter('');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const resetCategory = () => {
    setSelectedType(null);
    setSelection({});
    goToStep(0);
  };

  const goToAnswer = (index) => (index === 0 ? resetCategory() : goToStep(index));

  const handleTypeSelect = (type) => {
    completedRef.current = false;
    setSelectedType(type);
    setSelection({});
    goToStep(buildSelectorSteps(type, mode, {}, enums).length > 0 ? 1 : 0);
  };

  const handleOptionPick = (value) => {
    const index = stepIndex - 1;
    const next = applySelection(selection, selectorSteps, index, selector.initialDataKey, value, enums);
    setSelection(next);
    if (value == null) return;
    // The next step list can change with this answer (visibleWhen), so count it from the new answers.
    const nextSteps = buildSelectorSteps(selectedType, mode, next, enums);
    if (stepIndex < nextSteps.length) goToStep(stepIndex + 1);
  };

  const handleBack = () => {
    if (stepIndex === 0) {
      onCancel();
      return;
    }
    if (stepIndex === 1) {
      resetCategory();
      return;
    }
    goToStep(stepIndex - 1);
  };

  const triggerBrowseSearch = () => {
    if (isCreate || !selectedType) return;
    onComplete({ listingType: selectedType, selection: { ...selection } });
  };

  const SelectedForm = selectedType ? createFormRegistry[selectedType] : null;
  const isReadyToFinish = isCreate && !!SelectedForm && isCreateSelectionComplete(selectedType, selection, enums);

  useLayoutEffect(() => {
    if (!isReadyToFinish || completedRef.current) return;
    completedRef.current = true;
    onComplete({ listingType: selectedType, selection: { ...selection } });
  }, [isReadyToFinish, onComplete, selectedType, selection]);

  if (isReadyToFinish) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background-page px-4" role="status">
        <div className="flex flex-col items-center text-center">
          <Loader2
            className="h-6 w-6 animate-spin text-text-tertiary motion-reduce:animate-none"
            strokeWidth={1.5}
            aria-hidden
          />
          <p className="mt-3 text-base font-semibold text-text-primary">
            {t('prefilter_preparing_form', 'İlan formun hazırlanıyor…')}
          </p>
          <p className="mt-1 text-sm text-text-secondary">
            {t('prefilter_preparing_form_desc', 'Kategorine uygun alanlar yükleniyor.')}
          </p>
        </div>
      </div>
    );
  }

  /* Answers so far, one per answered step; each jumps back to its step. */
  const category = categories.find((c) => c.value === selectedType);
  const crumbs = selectedType
    ? [
        { index: 0, title: t('category', 'Kategori'), label: category?.label || selectedType },
        ...selectorSteps.slice(0, Math.max(stepIndex - 1, 0)).map((step, i) => {
          const value = selection?.[step.initialDataKey];
          const opt = resolveOptions(step, selection).find((o) => String(optionId(o)) === String(value));
          return { index: i + 1, title: stepTitle(step), label: opt ? optionLabel(opt) : t('prefilter_any', 'Tümü') };
        }),
      ]
    : [];

  const heading =
    stepIndex === 0
      ? isCreate
        ? t('prefilter_create_title', 'Ne satıyorsun?')
        : t('prefilter_browse_title', 'Ne arıyorsun?')
      : prefilterQuestion(selector?.initialDataKey) || stepTitle(selector);
  const scope = crumbs[crumbs.length - 1]?.label;

  if (stepIndex === 0 || !selector) {
    return (
      <div className="min-h-screen bg-background-page">
        <PageContainer className="space-y-9 pb-16 pt-8 sm:pt-10">
          <PageHeader
            title={heading}
            subtitle={
              isCreate
                ? t('prefilter_create_desc', 'Kategoriyi seç. Birkaç soruyla formu senin için hazırlayalım.')
                : t('prefilter_browse_desc', 'Kategori seç, istersen birkaç adımda sonuçları daralt.')
            }
            actions={
              isCreate ? null : (
                <Link
                  to={ROUTES.LISTINGS}
                  className={`inline-flex min-h-10 items-center gap-1.5 rounded text-base font-bold text-text-link hover:text-text-linkHover ${FOCUS}`}
                >
                  {t('browse_all_listings', 'Tüm İlanlara Gözat')}
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                </Link>
              )
            }
          />
          <CategoryTiles categories={categories} onPick={handleTypeSelect} />
        </PageContainer>
      </div>
    );
  }

  const options = resolveOptions(selector, selection);
  const selectedValue = selection?.[selector.initialDataKey] ?? null;
  const hasValue = isPrefilterValueFilled(selectedValue);
  const chosenOption = hasValue ? options.find((o) => String(optionId(o)) === String(selectedValue)) : null;
  const showContinue = !isLastStep && (hasValue || selector.optional);
  const resultsScope = chosenOption ? optionLabel(chosenOption) : scope;
  const query = optionFilter.trim().toLowerCase();
  const filtered = query
    ? options.filter(
        (opt) =>
          optionLabel(opt).toLowerCase().includes(query) ||
          (Array.isArray(opt.aliases) && opt.aliases.some((a) => String(a).toLowerCase().includes(query))),
      )
    : options;

  const actions = (showContinue || !isCreate) && (
    <>
      {!isCreate && (
        <Button size="lg" onClick={triggerBrowseSearch} className="w-full">
          <span className="truncate">
            {t('prefilter_show_scope_results', { defaultValue: '{{scope}} ilanlarını gör', scope: resultsScope })}
          </span>
        </Button>
      )}
      {showContinue && (
        <Button
          size="lg"
          variant={isCreate ? 'primary' : 'secondary'}
          onClick={() => goToStep(stepIndex + 1)}
          className="w-full"
        >
          {hasValue ? t('continue', 'Devam Et') : t('skip', 'Atla')}
          <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden />
        </Button>
      )}
    </>
  );

  return (
    <div className="min-h-screen bg-background-page">
      <PageContainer className="pt-8 sm:pt-10">
        <div className="flex items-start gap-4">
          <button
            type="button"
            onClick={handleBack}
            aria-label={t('back', 'Geri')}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-background-tertiary text-text-primary transition-colors duration-150 hover:bg-secondary-200 ${FOCUS}`}
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={1.5} aria-hidden />
          </button>
          <PageHeader
            title={heading}
            subtitle={
              isCreate
                ? t(
                    'prefilter_create_step_desc',
                    'Seçince sonraki soruya geçersin. Yayınlamadan önce hepsini değiştirebilirsin.',
                  )
                : t('prefilter_browse_step_desc', {
                    defaultValue: 'İstersen bu soruyu geç, {{scope}} ilanlarının hepsini gör.',
                    scope,
                  })
            }
          />
        </div>

        {/* Phones and tablets: progress and answers above the options; the panel takes over on desktop. */}
        <div className="mt-6 space-y-4 lg:hidden">
          <div
            className="flex gap-1.5"
            role="img"
            aria-label={t('prefilter_step_of', {
              defaultValue: 'Adım {{current}}/{{total}}',
              current: stepIndex + 1,
              total: totalSteps,
            })}
          >
            {Array.from({ length: totalSteps }, (_, i) => (
              <span key={i} className={`h-1 flex-1 rounded-full ${i <= stepIndex ? 'bg-text-primary' : 'bg-border'}`} />
            ))}
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('your_selections', 'Seçimlerin')}>
            {crumbs.map((crumb) => (
              <Chip key={crumb.index} selected={false} onClick={() => goToAnswer(crumb.index)}>
                <span className="truncate">{crumb.label}</span>
                <Pencil className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden />
                <span className="sr-only">{t('prefilter_change_selection', 'Bu seçimi değiştir')}</span>
              </Chip>
            ))}
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-x-14 lg:mt-10 lg:grid-cols-12">
          <div className="min-w-0 space-y-7 pb-10 lg:col-span-8 lg:pb-20">
            {options.length > SEARCH_THRESHOLD && (
              <SearchPill
                value={optionFilter}
                onChange={setOptionFilter}
                placeholder={t('prefilter_filter_options', {
                  defaultValue: '{{title}} ara',
                  title: stepTitle(selector),
                })}
              />
            )}
            {filtered.length === 0 ? (
              <EmptyState
                size="compact"
                icon={Search}
                title={t('prefilter_no_match', 'Eşleşen seçenek yok')}
                description={t('prefilter_no_match_desc', 'Farklı bir kelime dene.')}
                primaryAction={
                  query
                    ? { label: t('clear_search', 'Aramayı temizle'), onClick: () => setOptionFilter('') }
                    : undefined
                }
              />
            ) : (
              <PrefilterOptions
                options={filtered}
                total={options.length}
                selectedValue={selectedValue}
                onPick={handleOptionPick}
              />
            )}
          </div>

          <aside className="hidden lg:col-span-4 lg:block">
            <div className="sticky top-28 rounded-lg border border-border-light bg-background-primary p-6">
              <h2 className="text-lg font-semibold tracking-tight text-text-primary">
                {t('your_selections', 'Seçimlerin')}
              </h2>
              <ol className="mt-3 space-y-1.5">
                {crumbs.map((crumb) => (
                  <li key={crumb.index} className="flex min-h-11 items-center gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-text-primary text-background-primary">
                      <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-text-secondary">{crumb.title}</span>
                      <span className="block break-words text-base font-bold text-text-primary">{crumb.label}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => goToAnswer(crumb.index)}
                      aria-label={`${crumb.title}: ${t('prefilter_change_selection', 'Bu seçimi değiştir')}`}
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-text-primary transition-colors duration-150 hover:bg-background-tertiary ${FOCUS}`}
                    >
                      <Pencil className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                    </button>
                  </li>
                ))}
                <li aria-current="step" className="flex min-h-11 items-center gap-3">
                  <span
                    className="h-6 w-6 shrink-0 rounded-full border-8 border-text-primary bg-background-primary"
                    aria-hidden
                  />
                  <span className="text-base font-bold text-text-primary">{stepTitle(selector)}</span>
                </li>
                {selectorSteps.slice(stepIndex).map((step) => (
                  <li
                    key={step.initialDataKey}
                    className="flex min-h-11 items-center gap-3 text-sm text-text-secondary"
                  >
                    <span className="h-6 w-6 shrink-0 rounded-full border-2 border-border-dark" aria-hidden />
                    {stepTitle(step)}
                  </li>
                ))}
              </ol>
              {actions && <div className="mt-6 space-y-2.5">{actions}</div>}
            </div>
          </aside>
        </div>
      </PageContainer>
      {actions && (
        <div className="sticky bottom-0 z-10 flex flex-col gap-2 border-t border-border-light bg-background-page px-4 py-3 sm:flex-row sm:px-6 lg:hidden">
          {actions}
        </div>
      )}
    </div>
  );
};

export default ListingPrefilterSelectionFlow;
