import { VARIANTS } from './buttonStyles.js';

const SIZES = {
  sm: { box: 'h-8 w-8', icon: 'h-4 w-4' },
  md: { box: 'h-10 w-10', icon: 'h-5 w-5' },
  lg: { box: 'h-11 w-11', icon: 'h-5 w-5' },
};

const ICON_VARIANTS = {
  ...VARIANTS,
  // Inside a filled pill or field, where the ghost hover would not show.
  onFill: 'text-text-secondary hover:bg-secondary-200 hover:text-text-primary',
  // Lies on a photo, so it brings its own surface.
  overlay: 'bg-background-primary text-text-secondary shadow-sm hover:text-text-primary',
};

/** Round button that shows only an icon; `label` is what screen readers say. */
const IconButton = ({
  icon: Icon,
  label,
  variant = 'ghost',
  size = 'md',
  type = 'button',
  className = '',
  iconClassName = '',
  ...props
}) => (
  <button
    type={type}
    aria-label={label}
    className={`focus-ring inline-flex shrink-0 items-center justify-center rounded-full transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${ICON_VARIANTS[variant]} ${SIZES[size].box} ${className}`}
    {...props}
  >
    <Icon className={`${SIZES[size].icon} ${iconClassName}`} strokeWidth={1.5} aria-hidden />
  </button>
);

export default IconButton;
