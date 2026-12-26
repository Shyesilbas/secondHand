import { useTranslation } from 'react-i18next';
import { memo } from 'react';
import { Check } from 'lucide-react';

// Plain stepper: finished steps can be revisited, later ones cannot be skipped to.
const CheckoutProgressBar = ({ currentStep, steps, onStepChange }) => {
  const { t } = useTranslation();
  const active = steps.find((s) => s.id === currentStep) || steps[0];

  return (
    <nav aria-label={t('checkout_progress', 'Ödeme ilerlemesi')}>
      <ol className="hidden items-center justify-center gap-4 md:flex lg:gap-8">
        {steps.map((step) => {
          const done = currentStep > step.id;
          const current = currentStep === step.id;
          return (
            <li key={step.id} className="min-w-0">
              <button
                type="button"
                onClick={() => done && onStepChange(step.id)}
                disabled={!done}
                aria-current={current ? 'step' : undefined}
                className={`flex items-center gap-2.5 rounded-full py-1 pl-1 pr-3 text-sm transition-colors duration-150 ${
                  current
                    ? 'font-bold text-text-primary'
                    : done
                      ? 'font-medium text-text-primary hover:text-text-primary'
                      : 'cursor-default text-text-muted'
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold tabular-nums ${
                    done
                      ? 'bg-text-primary text-background-primary'
                      : current
                        ? 'bg-text-primary text-background-page'
                        : 'bg-background-tertiary text-text-tertiary'
                  }`}
                  aria-hidden
                >
                  {done ? <Check className="h-4 w-4" strokeWidth={2.5} /> : step.id}
                </span>
                <span className="whitespace-nowrap">{t(step.labelKey, step.label)}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="space-y-1.5 md:hidden">
        <div className="flex items-center justify-between text-sm">
          <span className="tabular-nums text-text-tertiary">
            {t('checkout_step_of', {
              defaultValue: 'Adım {{current}}/{{total}}',
              current: currentStep,
              total: steps.length,
            })}
          </span>
          <span className="truncate font-medium text-text-primary">{t(active.labelKey, active.label)}</span>
        </div>
        <div className="flex items-center gap-1.5" aria-hidden>
          {steps.map((step) => {
            const done = currentStep > step.id;
            const current = currentStep === step.id;
            return (
              <span
                key={step.id}
                className={`h-1 flex-1 rounded-full transition-colors duration-150 ${
                  done || current ? 'bg-text-primary' : 'bg-border'
                }`}
              />
            );
          })}
        </div>
      </div>
    </nav>
  );
};

export default memo(CheckoutProgressBar);
