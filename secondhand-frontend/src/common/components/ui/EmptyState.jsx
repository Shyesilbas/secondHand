import { Search } from 'lucide-react';
import Button from './Button.jsx';

// Sits directly on the page, card or dialog it is placed in; it never draws a box of its own.
const EmptyState = ({
  icon: Icon = Search,
  title,
  titleAs: TitleTag = 'h3',
  description,
  primaryAction,
  size = 'default',
  className = '',
  children,
}) => {
  const isCompact = size === 'compact';

  return (
    <div className={`px-4 text-center ${isCompact ? 'py-8' : 'py-14'} ${className}`}>
      <Icon
        className={`mx-auto text-text-muted ${isCompact ? 'mb-3 h-7 w-7' : 'mb-4 h-10 w-10'}`}
        strokeWidth={1.25}
        aria-hidden
      />
      <TitleTag className={`font-semibold text-text-primary ${isCompact ? 'text-base' : 'text-lg'}`}>{title}</TitleTag>
      {description && <p className="mx-auto mt-1.5 max-w-md text-sm text-text-secondary">{description}</p>}
      {(primaryAction || children) && (
        <div className={isCompact ? 'mt-4' : 'mt-6'}>
          {primaryAction && (
            <Button onClick={primaryAction.onClick} disabled={primaryAction.disabled}>
              {primaryAction.label}
            </Button>
          )}
          {children}
        </div>
      )}
    </div>
  );
};

export default EmptyState;
