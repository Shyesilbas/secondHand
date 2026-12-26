import { memo } from 'react';
import { Scale } from 'lucide-react';
import { useCompareToggle } from '../hooks/useCompareToggle.js';

const CompareButton = memo(({ listing, size = 'sm', className = '', variant = 'round' }) => {
  const { isAdded, isUnavailable, label, toggle } = useCompareToggle(listing);

  if (!listing) return null;

  // 'soft': filled 44px circle for the action row on the listing page.
  const isSoft = variant === 'soft';

  const handleClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggle();
  };

  const sizeClasses = {
    sm: 'h-8 w-8',
    md: 'h-9 w-9',
    lg: 'h-10 w-10',
  };

  const iconSizes = {
    sm: 'w-4 h-4',
    md: 'w-4 h-4',
    lg: 'w-5 h-5',
  };

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={isAdded}
      onClick={handleClick}
      disabled={isUnavailable}
      className={`${isSoft ? 'h-11 w-11 rounded-full' : `${sizeClasses[size]} rounded`} flex items-center justify-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus ${
        isSoft
          ? isAdded
            ? 'bg-accent-teal-50 text-accent-teal-800'
            : 'bg-background-tertiary text-text-primary hover:bg-secondary-200'
          : isAdded
            ? 'border border-accent-teal bg-accent-teal-50 text-accent-teal-800'
            : 'border border-border bg-background-primary text-text-secondary hover:border-card-border-hover hover:text-text-primary'
      } ${isUnavailable ? 'opacity-50 cursor-not-allowed' : ''} ${className}`}
      title={label}
    >
      <Scale className={isSoft ? 'h-5 w-5' : iconSizes[size]} strokeWidth={1.5} aria-hidden />
    </button>
  );
});

CompareButton.displayName = 'CompareButton';

export default CompareButton;
