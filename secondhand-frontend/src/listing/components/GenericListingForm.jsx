import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { useAuthState } from '../../auth/AuthContext.jsx';
import ImageUpload from '../../common/components/ImageUpload.jsx';
import { FormSection, LockedFacts } from '../../common/components/forms/FormPrimitives.jsx';
import ListingBasics from '../../common/components/forms/ListingBasics.jsx';
import LocationFields from '../../common/components/forms/LocationFields.jsx';
import Button from '../../common/components/ui/Button.jsx';
import { ROUTES } from '../../common/constants/routes.js';
import { useFormState } from '../../common/forms/hooks/useFormState.js';
import { useFormSubmission } from '../../common/forms/hooks/useFormSubmission.js';
import { useEnums } from '../../common/hooks/useEnums.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { getCreateFlowSelectorSteps, getListingConfig } from '../config/listingConfig.js';
import { formText } from '../config/listingFormCopy.js';
import { listingService } from '../services/listingService.js';
import { detailSectionId, fieldFact, isVisible, scrollToField } from '../utils/formFields.js';
import { resolveEnumLabel } from '../utils/listingDisplayFormat.js';
import { removeListingDraft, saveListingDraft } from '../utils/listingDraft.js';
import { isPrefilterValueFilled } from '../utils/prefilterSelection.js';
import { validationRegistry } from '../validation/ValidationRegistry.js';
import FormErrorNote from './form/FormErrorNote.jsx';
import ListingDetailSections from './form/ListingDetailSections.jsx';
import ListingPreviewPanel from './form/ListingPreviewPanel.jsx';
import ListingReview from './form/ListingReview.jsx';
import PublishTerms from './form/PublishTerms.jsx';
import ListingEditor from './ListingEditor.jsx';
import ListingWizard from './ListingWizard.jsx';

const PHOTO_SECTION = 'listing-form-photo';
const LOCATION_SECTION = 'listing-form-location';

/**
 * Listing form of every category, drawn from the vertical's `formSchema`. A new listing goes step by step
 * (`ListingWizard`) and ends in a review; an existing one is edited on a single page (`ListingEditor`).
 */
const GenericListingForm = ({
  listingType,
  onBack,
  initialData = null,
  draft = null,
  isEdit = false,
  isDraft = false,
  onUpdate = null,
  redirectRoute,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuthState();
  const notification = useNotification();
  const { enums, getListingTypeLabel } = useEnums();
  const listingConfig = useMemo(() => getListingConfig(listingType), [listingType]);
  const submitMutation = useMutation({
    mutationFn: (data) => (isEdit && onUpdate ? onUpdate(data) : listingConfig.service.create(data)),
  });
  const formSchema = listingConfig?.formSchema || null;
  const wizardSteps = useMemo(() => {
    const steps = Array.isArray(formSchema?.steps) ? formSchema.steps : [];
    if (!steps.length) return steps;
    const maxId = Math.max(...steps.map((s) => Number(s?.id ?? 0)));
    const summaryId = Number.isFinite(maxId) ? maxId + 1 : steps.length + 1;
    const localized = steps.map((s) => ({ ...s, title: formText(s.title) }));
    return [
      ...localized,
      {
        id: summaryId,
        title: t('listing_review_title', 'Kontrol et ve yayınla'),
        kind: 'summary',
      },
    ];
  }, [formSchema?.steps, t]);
  // Answers given on the category screen (/listings/prefilter) are shown under the title, not asked again.
  const lockedFieldNames = useMemo(() => {
    if (isEdit || !initialData) return new Set();
    return new Set(
      getCreateFlowSelectorSteps(listingType)
        .map((step) => step.initialDataKey)
        .filter((key) => key && isPrefilterValueFilled(initialData?.[key])),
    );
  }, [isEdit, initialData, listingType]);
  const normalizedInitialData = useMemo(() => {
    if (!formSchema) return initialData || null;
    if (typeof formSchema.normalizeInitialData !== 'function') return initialData || null;
    return formSchema.normalizeInitialData(initialData || null);
  }, [formSchema, initialData]);
  const mergedInitialData = useMemo(() => {
    const base = formSchema?.initialData && typeof formSchema.initialData === 'object' ? formSchema.initialData : {};
    return {
      ...base,
      ...(normalizedInitialData || {}),
    };
  }, [formSchema?.initialData, normalizedInitialData]);
  const totalSteps = wizardSteps?.length || 3;
  // A restored draft wins over the category answers it was started with.
  const startingData = useMemo(
    () => (draft ? { ...mergedInitialData, ...draft.data } : mergedInitialData),
    [draft, mergedInitialData],
  );
  const formState = useFormState({
    initialData: startingData,
    initialStep: draft?.step,
    totalSteps,
    listingType,
    validateStep: (step, data) => validationRegistry.getStepErrors(listingType, step, data, enums),
    validateAll: (data) => validationRegistry.getAllErrors(listingType, data, enums),
  });
  // Vehicle and real estate pay a creation fee; every other type is free to list and pays commission on sale.
  const requiresListingFee = (enums?.listingFeeConfig?.feeBearingTypes || []).includes(listingType);
  const submitIntentRef = useRef('DRAFT');
  const { handleSubmit } = useFormSubmission({
    submitFunction: submitMutation.mutateAsync,
    formState,
    validateAll: (data) => validationRegistry.getAllErrors(listingType, data, enums),
    // Leads to the first thing to fix; a new listing has to open its step first.
    onInvalid: (invalid) => {
      const faultyStep = isEdit
        ? null
        : (formSchema?.steps || []).find(
            (step) =>
              Object.keys(validationRegistry.getStepErrors(listingType, step.id, formState.formData, enums)).length > 0,
          );
      if (faultyStep) formState.goToStep(Number(faultyStep.id));
      requestAnimationFrame(() => scrollToField(Object.keys(invalid)[0]));
    },
    // A getter: the message must follow the button that was just pressed, not the last render.
    successMessage: () => {
      if (submitIntentRef.current === 'DRAFT') return t('listing_saved_draft', 'İlan taslak olarak kaydedildi.');
      if (isEdit && !isDraft) return t('listing_updated', 'İlan güncellendi.');
      if (!requiresListingFee) return t('listing_published', 'İlan yayınlandı.');
      return t('listing_saved_to_payment', 'İlan kaydedildi, ödeme sayfasına yönlendiriliyorsun.');
    },
    errorMessage: isEdit
      ? t('listing_update_failed', 'İlan güncellenemedi.')
      : t('listing_save_failed', 'İlan kaydedilemedi.'),
    onSuccess: (response) => {
      if (!isEdit) {
        removeListingDraft(user?.id, listingType);
      }
      // Publishing a new listing or a draft (e.g. a copy) continues to the listing fee payment.
      const publishing = submitIntentRef.current === 'PUBLISH' && (!isEdit || isDraft);
      if (!publishing) {
        navigate(redirectRoute || ROUTES.MY_LISTINGS);
      } else {
        const id = isEdit ? initialData?.id : response?.id || response?.data?.id;
        if (id && requiresListingFee) {
          navigate(`${ROUTES.PAY_LISTING_FEE}?listingId=${id}`);
        } else if (id) {
          // Fee-free types publish right away; a failed publish leaves the saved draft in My Listings.
          listingService
            .publishListing(id)
            .catch((err) =>
              notification.showError(
                t('publish_failed', 'İlan yayınlanamadı'),
                getErrorMessage(
                  err,
                  t('listing_publish_retry', 'İlan taslak olarak kaydedildi, İlanlarım sayfasından yayınlayabilirsin.'),
                ),
              ),
            )
            .finally(() => navigate(redirectRoute || ROUTES.MY_LISTINGS));
        } else {
          // Fallback if ID is null
          navigate(redirectRoute || ROUTES.MY_LISTINGS);
        }
      }
    },
  });
  const {
    formData,
    errors,
    currentStep,
    handleInputChange,
    handleDropdownChange,
    nextStep,
    prevStep,
    goToStep,
    validateCurrentStep,
  } = formState;

  useEffect(() => {
    if (isEdit || !user?.id) return;
    saveListingDraft(user.id, listingType, { selection: initialData || {}, data: formData, step: currentStep });
  }, [currentStep, formData, initialData, isEdit, listingType, user?.id]);

  const ctx = useMemo(() => {
    const setValue = (field, value) => handleDropdownChange(field, value);
    const setChecked = (field, checked) =>
      handleInputChange({
        target: {
          name: field,
          checked,
          type: 'checkbox',
        },
      });
    const getName = (enumKey, idOrValue, { upper = false } = {}) => {
      const n = resolveEnumLabel(enums, enumKey, idOrValue);
      return upper ? n.toUpperCase() : n;
    };
    return {
      enums,
      formData,
      errors,
      setValue,
      setChecked,
      getName,
      onInputChange: handleInputChange,
      isEdit,
    };
  }, [enums, errors, formData, handleDropdownChange, handleInputChange, isEdit]);
  useEffect(() => {
    if (!formSchema?.derivedFields?.length) return;
    formSchema.derivedFields.forEach((d) => {
      const sourceValue = formData?.[d.sourceField];
      const computed = ctx.getName(d.enumKey, sourceValue, {
        upper: Boolean(d.uppercase),
      });
      const nextValue = typeof d.transform === 'function' ? d.transform(computed, ctx) : computed;
      const currentValue = String(formData?.[d.targetField] ?? '');
      if (String(nextValue ?? '') !== currentValue) {
        ctx.setValue(d.targetField, nextValue ?? '');
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData, formSchema, enums]);

  // Effects re-run when the enums arrive too: catalog facts (e.g. a model's specs) live in the enums,
  // and the form can mount before they load.
  useEffect(() => {
    if (!formSchema?.effects?.length) return;
    formSchema.effects.forEach((fn) => {
      if (typeof fn === 'function') fn(ctx);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData, formSchema, enums]);

  if (!formSchema) return null;

  const isSaving = submitMutation.isPending;
  const publishes = !isEdit || isDraft;
  const showQuantity = Boolean(wizardSteps.find((step) => step.kind === 'basics')?.showQuantity);
  const detailSteps = wizardSteps.filter((step) => step.kind === 'details');
  const mediaStepIndex = wizardSteps.findIndex((step) => step.kind === 'mediaLocation');

  const submitAs = (intent) => (event) => {
    submitIntentRef.current = intent;
    handleSubmit(event);
  };
  const handleNext = () => {
    if (validateCurrentStep()) {
      nextStep();
      return;
    }
    // `errors` still holds the previous render's result here, so ask the validator for the current ones.
    const [firstError] = Object.keys(validationRegistry.getStepErrors(listingType, currentStep, formData, enums));
    if (firstError) scrollToField(firstError);
  };

  // Answers of the category screen, in the order they were given.
  const allFields = detailSteps.flatMap((step) => step.sections || []).flatMap((section) => section.fields || []);
  const answers = getCreateFlowSelectorSteps(listingType)
    .filter((step) => lockedFieldNames.has(step.initialDataKey))
    .map((step) => allFields.find((field) => field.name === step.initialDataKey))
    .filter(Boolean)
    .map((field) => fieldFact(field, ctx, t))
    .filter(Boolean);

  const basics = (
    <ListingBasics
      formData={formData}
      errors={errors}
      onInputChange={handleInputChange}
      enums={enums}
      showQuantity={showQuantity}
    />
  );
  const details = (step) => (
    <ListingDetailSections key={step.id} step={step} ctx={ctx} answeredFields={lockedFieldNames} />
  );
  const media = (
    <>
      <FormSection
        id={PHOTO_SECTION}
        title={t('photo', 'Fotoğraf')}
        description={t('photos_description', 'Net ve iyi ışıklı bir fotoğraf ekle.')}
      >
        <ImageUpload
          onImageUpload={(imageUrl) => ctx.setValue('imageUrl', imageUrl)}
          onImageRemove={() => ctx.setValue('imageUrl', '')}
          imageUrl={formData.imageUrl}
        />
      </FormSection>
      <FormSection
        id={LOCATION_SECTION}
        title={t('location', 'Konum')}
        description={t('location_description', 'Ürün nerede bulunuyor?')}
      >
        <LocationFields formData={formData} errors={errors} onInputChange={handleInputChange} />
      </FormSection>
    </>
  );

  const publishLabel = requiresListingFee
    ? t('pay_fee_and_publish', 'Ücreti öde ve yayınla')
    : t('publish_listing', 'İlanı yayınla');
  const actions = (secondary) => (
    <>
      <Button size="lg" onClick={submitAs('PUBLISH')} disabled={isSaving} className="w-full">
        {isSaving
          ? t('saving', 'Kaydediliyor...')
          : publishes
            ? publishLabel
            : t('save_changes', 'Değişiklikleri Kaydet')}
      </Button>
      {publishes ? (
        <Button variant={secondary} size="lg" onClick={submitAs('DRAFT')} disabled={isSaving} className="w-full">
          {t('save_draft', 'Taslağı Kaydet')}
        </Button>
      ) : (
        <Button variant={secondary} size="lg" onClick={onBack} disabled={isSaving} className="w-full">
          {t('discard', 'Vazgeç')}
        </Button>
      )}
    </>
  );

  if (isEdit) {
    const sections = [
      { id: 'listing-form-basics', label: t('title_and_description', 'Başlık ve açıklama') },
      { id: 'listing-form-sale', label: t('message_and_delivery', 'Mesaj ve teslimat') },
      ...detailSteps
        .flatMap((step) => step.sections || [])
        .filter((section) => section.title && isVisible(section, ctx))
        .map((section) => ({ id: detailSectionId(section), label: formText(section.title) })),
      { id: PHOTO_SECTION, label: t('photo', 'Fotoğraf') },
      { id: LOCATION_SECTION, label: t('location', 'Konum') },
    ];
    return (
      <ListingEditor
        title={isDraft ? t('complete_draft_title', 'Taslağı tamamla') : t('edit_listing_title', 'İlanı düzenle')}
        subtitle={
          isDraft
            ? t('complete_draft_desc', 'Bu ilan henüz yayında değil.')
            : t('edit_listing_desc', 'Değişiklikler kaydedince ilanda görünür.')
        }
        sections={sections}
        errors={errors}
        onBack={onBack}
        actions={actions('soft')}
        aside={
          <ListingPreviewPanel
            title={
              isDraft
                ? t('preview_after_publish', 'Yayınlayınca böyle görünecek')
                : t('preview_after_save', 'Kaydedince böyle görünecek')
            }
            formData={formData}
            previousPrice={isDraft ? undefined : initialData?.price}
          >
            {isDraft && (
              <div className="border-t border-border-dark/30 pt-5">
                <PublishTerms requiresListingFee={requiresListingFee} />
              </div>
            )}
            <FormErrorNote errors={errors} />
            {actions('secondary')}
          </ListingPreviewPanel>
        }
      >
        {basics}
        {detailSteps.map(details)}
        {media}
      </ListingEditor>
    );
  }

  const step = wizardSteps.find((s) => Number(s.id) === Number(currentStep));
  // Every field of the step may already be answered on the category screen.
  const nothingLeft =
    step?.kind === 'details' &&
    !(step.sections || []).some(
      (section) =>
        isVisible(section, ctx) &&
        (section.kind ||
          (section.fields || []).some((field) => !lockedFieldNames.has(field.name) && isVisible(field, ctx))),
    );

  return (
    <ListingWizard
      title={t('new_listing', 'Yeni İlan')}
      answers={[getListingTypeLabel(listingType), ...answers.map((answer) => answer.value)]}
      onChangeAnswers={onBack || (() => navigate(-1))}
      steps={wizardSteps}
      currentStep={currentStep}
      errors={errors}
      onNext={handleNext}
      onPrev={prevStep}
      onStepPick={goToStep}
      finalActions={actions('soft')}
      aside={
        step?.kind === 'summary' ? (
          <div className="rounded-lg border border-border-light bg-background-primary p-6">
            <PublishTerms requiresListingFee={requiresListingFee} />
            <div className="mt-6 hidden space-y-2.5 lg:block">{actions('secondary')}</div>
          </div>
        ) : (
          <ListingPreviewPanel
            title={t('preview_for_buyers', 'Alıcı böyle görecek')}
            formData={formData}
            photoStep={currentStep <= mediaStepIndex ? mediaStepIndex + 1 : undefined}
          />
        )
      }
    >
      {step?.kind === 'basics' && basics}
      {step?.kind === 'details' && !nothingLeft && details(step)}
      {nothingLeft && (
        <FormSection title={step.title}>
          <LockedFacts title={t('answered_in_category', 'Bunları kategori seçerken cevapladın')} rows={answers} />
        </FormSection>
      )}
      {step?.kind === 'mediaLocation' && media}
      {step?.kind === 'summary' && (
        <ListingReview steps={wizardSteps} ctx={ctx} showQuantity={showQuantity} onEdit={goToStep} />
      )}
    </ListingWizard>
  );
};

export default GenericListingForm;
