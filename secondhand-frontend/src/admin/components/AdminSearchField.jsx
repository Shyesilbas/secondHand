import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { inputNormal } from '../../common/components/forms/inputStyles.js';
import { useDebouncedValue } from '../../common/hooks/useDebouncedValue.js';

const DEBOUNCE_MS = 300;

/**
 * Live search box for admin lists: results follow the text as the admin types (debounced), Enter
 * applies at once, and the clear button empties it. `value` is the committed filter (usually from the
 * URL); `onSearch` receives the trimmed text.
 */
const AdminSearchField = ({ value, onSearch, placeholder, className = 'relative min-w-0 flex-1 sm:max-w-sm' }) => {
  const { t } = useTranslation();
  const [text, setText] = useState(value || '');
  const debounced = useDebouncedValue(text, DEBOUNCE_MS);
  const lastSent = useRef(value || '');

  // Keep the box in step when the filter changes from outside (back button, cross-link).
  useEffect(() => {
    if ((value || '') !== lastSent.current) {
      lastSent.current = value || '';
      setText(value || '');
    }
  }, [value]);

  const send = (raw) => {
    const next = raw.trim();
    if (next === lastSent.current) return;
    lastSent.current = next;
    onSearch(next);
  };

  useEffect(() => {
    send(debounced);
    // onSearch is a fresh closure on each render of the parent; only the text decides.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  return (
    <form
      role="search"
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        send(text);
      }}
    >
      <Search
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-tertiary"
        strokeWidth={1.5}
        aria-hidden
      />
      <input
        type="text"
        inputMode="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        className={`${inputNormal} pl-9 pr-9`}
        aria-label={placeholder}
      />
      {text && (
        <button
          type="button"
          onClick={() => {
            setText('');
            send('');
          }}
          className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-text-tertiary transition-colors duration-150 hover:text-text-primary"
          aria-label={t('admin_search_clear', 'Aramayı temizle')}
        >
          <X className="h-4 w-4" strokeWidth={1.5} aria-hidden />
        </button>
      )}
    </form>
  );
};

export default AdminSearchField;
