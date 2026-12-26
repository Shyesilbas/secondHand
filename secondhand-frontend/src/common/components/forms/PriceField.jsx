import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';
import { PriceInput } from '../ui/PriceInput.jsx';
import { inputLead } from './inputStyles.js';

/** Large price input with the currency inside the field; without `onCurrencyChange` the currency is only shown. */
const PriceField = ({
  id,
  value,
  onChange,
  currency = 'TRY',
  currencies,
  onCurrencyChange,
  hasError = false,
  ...props
}) => {
  const { t } = useTranslation();
  return (
    <span
      className={`flex h-14 items-center rounded-md border bg-background-primary transition-colors focus-within:ring-2 focus-within:ring-border-focus ${hasError ? 'border-status-error' : 'border-border hover:border-card-border-hover'}`}
    >
      <PriceInput
        id={id}
        value={value}
        onChange={onChange}
        className={`${inputLead} min-w-0 flex-1 border-0 bg-transparent tabular-nums text-text-primary focus:border-0 focus:ring-0`}
        {...props}
      />
      {onCurrencyChange ? (
        <span className="relative h-full shrink-0">
          <select
            name="currency"
            value={currency}
            onChange={onCurrencyChange}
            aria-label={t('currency', 'Para Birimi')}
            className="h-full cursor-pointer appearance-none rounded-md bg-transparent pl-3 pr-10 text-sm font-bold text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            {currencies?.map((option) => (
              <option key={option.value} value={option.value}>
                {option.symbol} {option.value}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3.5 top-5 h-4 w-4 text-text-primary"
            strokeWidth={1.5}
            aria-hidden
          />
        </span>
      ) : (
        <span className="shrink-0 pr-4 text-sm font-bold text-text-primary">{currency}</span>
      )}
    </span>
  );
};

export default PriceField;
