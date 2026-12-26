import { AlertCircle } from 'lucide-react';

const SHOWN_MAX = 3;

/** What still blocks the form, next to its buttons; the fields themselves show the same messages. */
const FormErrorNote = ({ errors, className = '' }) => {
  const messages = Object.values(errors || {}).filter(Boolean);
  if (!messages.length) return null;
  return (
    <p role="alert" className={`flex items-start gap-2 text-sm font-semibold text-status-error-text ${className}`}>
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
      {messages.slice(0, SHOWN_MAX).join(' ')}
      {messages.length > SHOWN_MAX ? ` +${messages.length - SHOWN_MAX}` : ''}
    </p>
  );
};

export default FormErrorNote;
