import { useTranslation } from 'react-i18next';
import { useEffect } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import PageContainer from '../../common/components/layout/PageContainer.jsx';
import Button from '../../common/components/ui/Button.jsx';
import PageHeader from '../../common/components/ui/PageHeader.jsx';
import FormErrorNote from './form/FormErrorNote.jsx';

/**
 * Step shell of a new listing: title with the category answers, a row of steps, the form, and `aside` beside it.
 * The last step's actions (`finalActions`) sit in `aside` on desktop and in the bottom bar below that.
 */
const ListingWizard = ({
  title,
  answers,
  onChangeAnswers,
  steps,
  currentStep,
  errors,
  onNext,
  onPrev,
  onStepPick,
  aside,
  finalActions,
  children,
}) => {
  const { t } = useTranslation();
  const isLastStep = currentStep >= steps.length;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [currentStep]);

  return (
    <div className="min-h-screen bg-background-page">
      <PageContainer className="pt-8 sm:pt-10">
        <PageHeader title={title} />
        <p className="mt-2 flex flex-wrap items-center gap-x-3 text-base text-text-secondary">
          <span className="min-w-0 break-words">{answers.join(' · ')}</span>
          <button
            type="button"
            onClick={onChangeAnswers}
            className="min-h-10 rounded font-semibold text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            {t('change', 'Değiştir')}
          </button>
        </p>

        <nav aria-label={t('form_steps', 'Form adımları')} className="mt-5">
          <ol className="flex gap-1.5 sm:gap-4">
            {steps.map((step, index) => {
              const done = step.id < currentStep;
              const active = step.id === currentStep;
              const body = (
                <>
                  <span className={`block h-1 rounded-full ${done || active ? 'bg-text-primary' : 'bg-border'}`} />
                  <span
                    className={`mt-3 hidden items-center gap-1.5 text-sm sm:flex ${active ? 'font-bold text-text-primary' : done ? 'font-semibold text-text-primary' : 'text-text-tertiary'}`}
                  >
                    {done ? (
                      <Check className="h-4 w-4 shrink-0 text-text-secondary" strokeWidth={2.5} aria-hidden />
                    ) : (
                      <span className="tabular-nums">{index + 1}</span>
                    )}
                    {step.title}
                  </span>
                </>
              );
              return (
                <li key={step.id} aria-current={active ? 'step' : undefined} className="min-w-0 flex-1">
                  {done ? (
                    <button
                      type="button"
                      aria-label={step.title}
                      onClick={() => onStepPick(step.id)}
                      className="block w-full rounded py-2 text-left hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus sm:py-0"
                    >
                      {body}
                    </button>
                  ) : (
                    <div className="py-2 sm:py-0">{body}</div>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="mt-1 text-sm font-semibold text-text-primary sm:hidden">
            {t('wizard_step_of', {
              defaultValue: 'Adım {{current}}/{{total}}',
              current: currentStep,
              total: steps.length,
            })}
            {' · '}
            {steps[currentStep - 1]?.title}
          </p>
        </nav>

        <div className="mt-8 grid grid-cols-1 gap-x-14 gap-y-9 sm:mt-10 lg:grid-cols-12">
          <div className="min-w-0 space-y-9 lg:col-span-8 lg:pb-10">{children}</div>
          <aside className={`lg:col-span-4 lg:block ${isLastStep ? 'pb-9' : 'hidden'}`}>
            <div className="lg:sticky lg:top-28">{aside}</div>
          </aside>
        </div>
      </PageContainer>

      <div
        className={`sticky bottom-0 z-10 border-t border-border-light bg-background-page ${isLastStep ? 'lg:hidden' : ''}`}
      >
        <PageContainer className="py-3">
          <FormErrorNote errors={errors} className="mb-2.5" />
          {isLastStep ? (
            <div className="flex flex-col gap-2 sm:flex-row-reverse">{finalActions}</div>
          ) : (
            <div className="flex items-center gap-3">
              {currentStep > 1 && (
                <Button variant="soft" size="lg" onClick={onPrev}>
                  <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                  {t('back', 'Geri')}
                </Button>
              )}
              <Button size="lg" onClick={onNext} className="flex-1 sm:flex-none">
                {t('continue', 'Devam Et')}
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              </Button>
              {currentStep === 1 && (
                <span className="hidden text-sm text-text-tertiary sm:block">
                  {t('wizard_draft_kept', 'Cevapların bu cihazda 30 gün saklanır.')}
                </span>
              )}
            </div>
          )}
        </PageContainer>
      </div>
    </div>
  );
};

export default ListingWizard;
