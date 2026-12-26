import { useTranslation } from 'react-i18next';
import { FileText } from 'lucide-react';
import PageContainer from '../../../common/components/layout/PageContainer.jsx';
import Button from '../../../common/components/ui/Button.jsx';
import { useEnums } from '../../../common/hooks/useEnums.js';
import { getListingConfig } from '../../config/listingConfig.js';
import { formText } from '../../config/listingFormCopy.js';

/** Asks what to do with an unfinished listing of the same category before a new one would replace it. */
const ResumeDraft = ({ draft, listingType, onResume, onStartNew }) => {
  const { t } = useTranslation();
  const { getListingTypeLabel } = useEnums();
  const formSteps = getListingConfig(listingType)?.formSchema?.steps || [];
  // The review comes after the category's own steps.
  const total = formSteps.length + 1;
  const current = Math.min(Math.max(1, draft.step || 1), total);
  const stepTitle = formText(formSteps[current - 1]?.title) || t('listing_review_title', 'Kontrol et ve yayınla');

  return (
    <div className="min-h-screen bg-background-page">
      <PageContainer className="max-w-5xl py-8 sm:py-14">
        <section className="flex flex-col gap-7 rounded-lg border border-border-light bg-background-primary p-6 sm:p-9 md:flex-row md:items-center md:gap-10">
          <div className="flex aspect-square w-full max-w-xs shrink-0 items-center justify-center overflow-hidden rounded-md bg-secondary-200 md:w-72">
            {draft.data.imageUrl ? (
              <img src={draft.data.imageUrl} alt="" className="h-full w-full object-contain" />
            ) : (
              <FileText className="h-10 w-10 text-text-tertiary" strokeWidth={1.5} aria-hidden />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-text-secondary">
              {t('listing_draft_eyebrow', {
                defaultValue: '{{category}}, yarım kalan ilan',
                category: getListingTypeLabel(listingType),
              })}
            </p>
            <h1 className="mt-1 break-words text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">
              {String(draft.data.title || '').trim() || t('untitled_listing', 'İsimsiz İlan')}
            </h1>
            <p className="mt-3 text-base text-text-secondary">
              {t('listing_draft_where', {
                defaultValue: '"{{step}}" adımında kaldın. Yeni ilana başlarsan bu bilgiler silinir.',
                step: stepTitle,
              })}
            </p>
            <div className="mt-5 flex gap-1.5" aria-hidden>
              {Array.from({ length: total }, (_, index) => (
                <span
                  key={index}
                  className={`h-1 flex-1 rounded-full ${index < current - 1 ? 'bg-text-primary' : 'bg-border'}`}
                />
              ))}
            </div>
            <p className="mt-2 text-sm text-text-secondary">
              {t('listing_draft_progress', {
                defaultValue: '{{total}} adımın {{done}} tanesi tamam',
                total,
                done: current - 1,
              })}
            </p>
            <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
              <Button size="lg" onClick={onResume}>
                {t('listing_draft_resume', 'Kaldığın yerden devam et')}
              </Button>
              <Button variant="secondary" size="lg" onClick={onStartNew}>
                {t('listing_draft_start_new', 'Yeni ilana başla')}
              </Button>
            </div>
          </div>
        </section>
      </PageContainer>
    </div>
  );
};

export default ResumeDraft;
