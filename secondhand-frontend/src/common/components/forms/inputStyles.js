// Field classes for inputs, selects and textareas (1px border, 44px tall, 2px focus ring).
const inputCore =
  'rounded-md border bg-background-primary text-sm text-text-primary placeholder:text-text-muted transition-colors focus:outline-none focus:ring-2 focus:ring-border-focus';
const inputBase = `w-full px-3.5 py-2.5 ${inputCore}`;
export const inputNormal = `${inputBase} border-border hover:border-card-border-hover focus:border-border-focus`;
export const inputError = `${inputBase} border-status-error focus:border-status-error focus:ring-status-error-border`;
export const selectCompact = `h-9 w-auto shrink-0 px-3 py-1 font-medium text-text-secondary ${inputCore} border-border hover:border-card-border-hover focus:border-border-focus`;
// The leading field of a form (title, price).
export const inputLead = 'h-14 px-4 text-lg font-bold tracking-tight';
