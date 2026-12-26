import { useTranslation } from 'react-i18next';
import Button from '../../../common/components/ui/Button.jsx';

/** Shared step footer: the step's primary action, a "Back" button and an optional hint. */
const CheckoutStepFooter = ({ onBack, backLabel, backDisabled = false, hint = null, children }) => {
  const { t } = useTranslation();
  return (
    <div className="border-t border-border-light pt-7">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        {children}
        <Button
          variant="ghost"
          size={children ? 'xl' : 'md'}
          className="!px-5"
          onClick={onBack}
          disabled={backDisabled}
        >
          {backLabel || t('back', 'Geri')}
        </Button>
      </div>
      {/* The hint sits under the primary action it explains (why it is disabled). */}
      {hint && (
        <p className="mt-3 text-sm text-text-tertiary" role="status">
          {hint}
        </p>
      )}
    </div>
  );
};

export default CheckoutStepFooter;
