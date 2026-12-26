const VARIANT_CLASSES = {
  neutral: 'bg-background-tertiary text-text-secondary',
  muted: 'bg-background-tertiary text-text-tertiary',
  info: 'bg-status-info-bg text-status-info-text',
  success: 'bg-status-success-bg text-status-success-text',
  warning: 'bg-status-warning-bg text-status-warning-text',
  error: 'bg-status-error-bg text-status-error-text',
  primary: 'bg-background-tertiary text-primary',
};

const DOT_CLASSES = {
  neutral: 'bg-text-tertiary',
  muted: 'bg-text-tertiary',
  info: 'bg-status-info',
  success: 'bg-status-success',
  warning: 'bg-status-warning',
  error: 'bg-status-error',
  primary: 'bg-primary',
};

const SIZE_CLASSES = {
  sm: 'px-2 py-0.5 text-xs',
  md: 'px-2.5 py-1 text-xs',
};

const badgeClasses = ({ variant = 'neutral', size = 'md', className = '' } = {}) =>
  `inline-flex items-center gap-1.5 rounded-full font-semibold leading-tight tabular-nums ${
    SIZE_CLASSES[size] || SIZE_CLASSES.md
  } ${VARIANT_CLASSES[variant] || VARIANT_CLASSES.neutral} ${className}`.trim();

const Badge = ({
  variant = 'neutral',
  size = 'md',
  dot = false,
  icon: Icon,
  as: Component = 'span',
  className = '',
  children,
  ...rest
}) => (
  <Component className={badgeClasses({ variant, size, className })} {...rest}>
    {dot && (
      <span
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT_CLASSES[variant] || DOT_CLASSES.neutral}`}
        aria-hidden
      />
    )}
    {Icon && <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden />}
    {children}
  </Component>
);

export default Badge;
