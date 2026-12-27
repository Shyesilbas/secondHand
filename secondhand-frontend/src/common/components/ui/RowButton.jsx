const SIZES = {
  // An entry of a dropdown menu.
  sm: 'min-h-10 gap-2.5 px-3 py-2 text-sm',
  // A row of a list in a page or dialog.
  lg: 'gap-4 px-3 py-3 text-base',
};

/** Full-width row that acts as one button; the content is up to the caller. */
const RowButton = ({ size = 'lg', danger = false, type = 'button', className = '', ...props }) => (
  <button
    type={type}
    className={`focus-ring group flex w-full items-center rounded-md text-left transition-colors duration-150 hover:bg-background-tertiary disabled:cursor-not-allowed disabled:opacity-50 ${danger ? 'text-status-error-text' : 'text-text-primary'} ${SIZES[size]} ${className}`}
    {...props}
  />
);

export default RowButton;
