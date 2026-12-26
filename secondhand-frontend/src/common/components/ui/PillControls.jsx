import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';
import { ChevronDown, Search, X } from 'lucide-react';

// Borderless controls that sit straight on the page ground, above a list.
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus';
const FIELD = `h-11 rounded-full border-0 bg-background-tertiary text-sm text-text-primary ${FOCUS}`;

/** Search field with a clear button; `onChange` receives the text. */
export const SearchPill = ({ value, onChange, onClear, placeholder, className = '' }) => {
  const { t } = useTranslation();
  return (
    <div className={`relative min-w-0 ${className}`}>
      <Search
        className="pointer-events-none absolute left-4 top-3 h-5 w-5 text-text-tertiary"
        strokeWidth={1.5}
        aria-hidden
      />
      <input
        type="search"
        inputMode="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={`${FIELD} w-full pl-12 pr-11 placeholder:text-text-tertiary [&::-webkit-search-cancel-button]:hidden`}
      />
      {value ? (
        <button
          type="button"
          onClick={onClear ?? (() => onChange(''))}
          className={`absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-full text-text-tertiary hover:bg-secondary-200 hover:text-text-primary ${FOCUS}`}
          aria-label={t('orders_ui_clear', 'Temizle')}
        >
          <X className="h-4 w-4" strokeWidth={1.5} aria-hidden />
        </button>
      ) : null}
    </div>
  );
};

/** Native select drawn as a pill; `children` are the options. */
export const SelectPill = ({ label, value, onChange, children, disabled = false, className = '' }) => (
  <span className={`relative inline-flex shrink-0 ${className}`}>
    <select
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className={`${FIELD} w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 appearance-none pl-5 pr-10 font-semibold`}
    >
      {children}
    </select>
    <ChevronDown
      className="pointer-events-none absolute right-4 top-3.5 h-4 w-4 text-text-primary"
      strokeWidth={1.5}
      aria-hidden
    />
  </span>
);

/** One-of-many filter: `items` are `{ key, label, count? }`, a count shows when it is above zero. */
export const FilterPills = ({ items, activeKey, onChange, label, className = '' }) => (
  <div
    className={`-mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0 ${className}`}
    role="group"
    aria-label={label}
  >
    {items.map((item) => {
      const active = item.key === activeKey;
      return (
        <button
          key={item.key}
          type="button"
          aria-pressed={active}
          onClick={() => onChange(item.key)}
          className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-5 text-sm font-semibold transition-colors duration-150 ${FOCUS} ${
            active
              ? 'bg-text-primary text-background-primary'
              : 'bg-background-tertiary text-text-primary hover:bg-secondary-200'
          }`}
        >
          {item.label}
          {item.count > 0 && <span className="font-medium tabular-nums opacity-80">{item.count}</span>}
        </button>
      );
    })}
  </div>
);

/** Two or three sibling pages as a segmented track; `items` are `{ to, label }`. */
export const LinkSwitch = ({ items, label }) => (
  <nav className="inline-flex rounded-full bg-background-tertiary p-1" aria-label={label}>
    {items.map((item) => (
      <NavLink
        key={item.to}
        to={item.to}
        end
        className={({ isActive }) =>
          `inline-flex h-10 items-center whitespace-nowrap rounded-full px-5 text-sm font-semibold transition-colors duration-150 ${FOCUS} ${
            isActive
              ? 'bg-background-primary text-text-primary shadow-sm'
              : 'text-text-tertiary hover:text-text-primary'
          }`
        }
      >
        {item.label}
      </NavLink>
    ))}
  </nav>
);
