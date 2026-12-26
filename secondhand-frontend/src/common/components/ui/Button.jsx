const VARIANTS = {
  primary: 'bg-primary text-text-inverse hover:bg-primary-hover',
  secondary:
    'border border-border bg-background-primary text-text-primary hover:border-card-border-hover hover:bg-background-secondary',
  // Filled without an edge.
  soft: 'bg-background-tertiary text-text-primary hover:bg-secondary-200',
  ghost: 'text-text-secondary hover:bg-background-tertiary hover:text-text-primary',
  danger: 'text-status-error-text hover:bg-status-error-bg',
  // The confirming button of a dialog that deletes, cancels or closes something.
  destructive: 'bg-status-error text-white hover:bg-status-error/90',
};

const SIZES = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-10 px-5 text-sm',
  lg: 'h-11 px-6 text-sm',
  xl: 'h-12 px-7 text-base',
  icon: 'h-8 w-8 text-sm',
};

// Shared with links that look like buttons (e.g. <Link className={buttonClasses()} />).
// eslint-disable-next-line react-refresh/only-export-components
export const buttonClasses = (variant = 'primary', size = 'md') =>
  `inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]}`;

const Button = ({ variant = 'primary', size = 'md', type = 'button', className = '', ...props }) => (
  <button type={type} className={`${buttonClasses(variant, size)} ${className}`} {...props} />
);

export default Button;
