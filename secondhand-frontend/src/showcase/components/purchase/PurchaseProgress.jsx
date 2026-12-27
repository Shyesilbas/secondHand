import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { PURCHASE_STEPS } from './purchaseSteps.js';

/** Where the buyer stands in the three steps. */
const PurchaseProgress = ({ currentStep }) => {
  const { t } = useTranslation();
  return (
    <ol className="mb-6 grid grid-cols-3 gap-2">
      {PURCHASE_STEPS.map((item) => {
        const isActive = currentStep === item.step;
        const isDone = currentStep > item.step;
        return (
          <li key={item.step} aria-current={isActive ? 'step' : undefined} className="min-w-0">
            <div
              className={`h-1 rounded-full transition-colors duration-150 ${
                isActive || isDone ? 'bg-text-primary' : 'bg-border'
              }`}
            />
            <div className="mt-2 flex items-center gap-1.5">
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                  isDone
                    ? 'bg-text-primary text-background-primary'
                    : isActive
                      ? 'border border-accent-teal text-accent-teal-800'
                      : 'border border-border text-text-muted'
                }`}
              >
                {isDone ? <Check className="h-3 w-3" strokeWidth={2} /> : item.step}
              </span>
              <span
                className={`truncate text-sm ${
                  isActive
                    ? 'font-semibold text-text-primary'
                    : isDone
                      ? 'font-medium text-text-secondary'
                      : 'text-text-muted'
                }`}
              >
                {t(item.labelKey, item.label)}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
};

export default PurchaseProgress;
