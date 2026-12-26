import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Check, Lock, Minus, Plus } from 'lucide-react';

// Shared by the listing and location forms so every field error and section looks the same.
export const FieldError = ({ error, id, className = '' }) => {
  if (!error) return null;
  return (
    <p role="alert" id={id} className={`mt-1.5 flex items-center gap-1.5 text-xs text-status-error-text ${className}`}>
      <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden />
      <span>{error}</span>
    </p>
  );
};

/**
 * One form section: title and description on the left, fields on the right from `lg` up (stacked below).
 * Put sections inside `SectionStack` so they get one divider between them instead of a card each.
 */
export const SectionCard = ({ title, description, children, className = '' }) => {
  const hasHeader = Boolean(title || description);
  return (
    <section className={`grid grid-cols-1 gap-x-8 gap-y-4 py-6 first:pt-0 last:pb-0 lg:grid-cols-3 ${className}`}>
      {hasHeader && (
        <div className="lg:pr-2">
          {title && <h3 className="text-base font-bold tracking-tight text-text-primary">{title}</h3>}
          {description && <p className="mt-1 text-sm text-text-secondary">{description}</p>}
        </div>
      )}
      <div className={`min-w-0 ${hasHeader ? 'lg:col-span-2' : 'lg:col-span-3'}`}>{children}</div>
    </section>
  );
};

export const SectionStack = ({ children, className = '' }) => (
  <div className={`divide-y divide-border-light ${className}`}>{children}</div>
);

/** One radio choice with a title and an optional explanation; the tile itself is the control. */
export const ChoiceTile = ({ name, checked, onSelect, title, description, disabled = false }) => (
  <label
    className={`flex items-start gap-3 rounded-md border p-4 text-sm transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-border-focus ${
      checked ? 'border-accent-teal ring-1 ring-accent-teal' : 'border-border'
    } ${disabled ? 'opacity-60' : `cursor-pointer ${checked ? '' : 'hover:border-card-border-hover'}`}`}
  >
    <input
      type="radio"
      name={name}
      checked={checked}
      disabled={disabled}
      onChange={onSelect}
      className="mt-0.5 h-4 w-4 shrink-0 accent-accent-teal focus:outline-none"
    />
    <span className="min-w-0">
      <span className="block font-semibold text-text-primary">{title}</span>
      {description && <span className="mt-0.5 block text-text-secondary">{description}</span>}
    </span>
  </label>
);

/** Toggle chip for short options: presets, types, scopes. */
export const Chip = ({ selected, onClick, disabled = false, children }) => (
  <button
    type="button"
    aria-pressed={selected}
    disabled={disabled}
    onClick={onClick}
    className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus disabled:opacity-50 ${
      selected
        ? 'bg-text-primary text-background-primary'
        : 'bg-background-tertiary text-text-secondary hover:bg-secondary-200 hover:text-text-primary'
    }`}
  >
    {children}
  </button>
);

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus';

/** Section of a page form: heading above the fields; stacked sections get one divider between them. */
export const FormSection = ({ id, title, description, action, children }) => (
  <section id={id} className="scroll-mt-32 space-y-5 border-t border-border-light pt-9 first:border-t-0 first:pt-0">
    {title && (
      <div className="flex items-baseline justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight text-text-primary">{title}</h2>
          {description && <p className="mt-1 text-sm text-text-tertiary">{description}</p>}
        </div>
        {action}
      </div>
    )}
    {children}
  </section>
);

/** Field name; `optional` marks the exception, so required fields need no star. */
export const FieldLabel = ({ as: Tag = 'label', optional = false, counter, children, ...props }) => {
  const { t } = useTranslation();
  return (
    <span className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
      <Tag className="font-semibold text-text-primary" {...props}>
        {children}
        {optional && <span className="font-normal text-text-tertiary"> {t('field_optional', 'isteğe bağlı')}</span>}
      </Tag>
      {counter && <span className="shrink-0 tabular-nums text-text-tertiary">{counter}</span>}
    </span>
  );
};

/** Input with its unit inside the field; `className` is one of the field classes of inputStyles. */
export const UnitInput = ({ unit, className = '', ...props }) => (
  <span className="relative block">
    <input className={`${className} ${unit ? 'pr-20' : ''}`} {...props} />
    {unit && (
      <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm font-semibold text-text-tertiary">
        {unit}
      </span>
    )}
  </span>
);

/**
 * Short option list shown at once instead of a dropdown. `options` are `{ value, label }`; picking the chosen
 * option again clears it when the field is optional. More than `maxVisible` options fold behind a button.
 */
export const ChoicePills = ({
  label,
  note,
  options,
  value,
  multiple = false,
  optional = false,
  showOptional = optional,
  maxVisible = 10,
  onChange,
}) => {
  const { t } = useTranslation();
  const labelId = useId();
  const [expanded, setExpanded] = useState(false);
  const chosen = (multiple ? value || [] : [value]).map(String);
  const isChosen = (option) => chosen.includes(String(option.value));
  const visible = expanded ? options : options.filter((option, index) => index < maxVisible || isChosen(option));
  const hiddenCount = options.length - visible.length;

  const pick = (option) => {
    if (multiple) {
      onChange(
        isChosen(option) ? value.filter((v) => String(v) !== String(option.value)) : [...(value || []), option.value],
      );
    } else if (!isChosen(option)) {
      onChange(option.value);
    } else if (optional) {
      onChange('');
    }
  };

  return (
    <div role="group" aria-labelledby={labelId}>
      <FieldLabel as="span" id={labelId} optional={showOptional}>
        {label}
      </FieldLabel>
      {note && <p className="-mt-0.5 mb-2 text-sm text-text-tertiary">{note}</p>}
      <div className="flex flex-wrap gap-2">
        {visible.map((option) => (
          <Chip key={option.value} selected={isChosen(option)} onClick={() => pick(option)}>
            {isChosen(option) && <Check className="h-4 w-4 shrink-0" strokeWidth={2.5} aria-hidden />}
            {option.label}
          </Chip>
        ))}
        {hiddenCount > 0 && (
          <Chip selected={false} onClick={() => setExpanded(true)}>
            {t('form_more_options', { defaultValue: '+{{total}} seçenek', total: hiddenCount })}
          </Chip>
        )}
      </div>
    </div>
  );
};

/** On/off setting on one row. */
export const SwitchRow = ({ name, checked, onChange, label, description, disabled = false }) => (
  <label className={`flex items-center gap-5 py-3.5 ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}>
    <span className="min-w-0 flex-1">
      <span className="block text-base font-semibold text-text-primary">{label}</span>
      {description && <span className="mt-0.5 block text-sm text-text-tertiary">{description}</span>}
    </span>
    <input
      type="checkbox"
      role="switch"
      name={name}
      checked={checked}
      disabled={disabled}
      onChange={(e) => onChange(e.target.checked)}
      className="peer sr-only"
    />
    <span
      aria-hidden
      className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-border-focus peer-focus-visible:ring-offset-2 ${checked ? 'bg-primary' : 'bg-border-dark'}`}
    >
      <span
        className={`h-6 w-6 rounded-full bg-white transition-transform duration-150 motion-reduce:transition-none ${checked ? 'translate-x-5' : ''}`}
      />
    </span>
  </label>
);

/** Yes / no question that may stay unanswered (`value` null); picking the chosen answer again clears it. */
export const YesNoRow = ({ label, value, onChange }) => {
  const { t } = useTranslation();
  const labelId = useId();
  return (
    <div role="group" aria-labelledby={labelId} className="flex items-center gap-4 py-3.5">
      <span id={labelId} className="min-w-0 flex-1 text-base font-semibold text-text-primary">
        {label}
      </span>
      <span className="flex shrink-0 rounded-full bg-background-tertiary p-0.5">
        {[
          [true, t('yes', 'Evet')],
          [false, t('no', 'Hayır')],
        ].map(([answer, text]) => (
          <button
            key={text}
            type="button"
            aria-pressed={value === answer}
            onClick={() => onChange(value === answer ? null : answer)}
            className={`h-10 rounded-full px-4 text-sm font-semibold transition-colors duration-150 ${FOCUS} ${
              value === answer
                ? 'bg-background-primary text-text-primary shadow-sm'
                : 'text-text-tertiary hover:text-text-primary'
            }`}
          >
            {text}
          </button>
        ))}
      </span>
    </div>
  );
};

/** Values the seller cannot change, e.g. filled from the catalog; `rows` are `{ label, value }`. */
export const LockedFacts = ({ title, rows }) => (
  <div className="rounded-lg bg-background-tertiary px-5 py-4">
    <p className="flex items-center gap-2 text-sm font-bold text-text-primary">
      <Lock className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
      {title}
    </p>
    <dl className="mt-3 grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-4">
      {rows.map((row) => (
        <div key={row.label} className="min-w-0">
          <dt className="text-sm text-text-tertiary">{row.label}</dt>
          <dd className="break-words text-base font-semibold text-text-primary">{row.value}</dd>
        </div>
      ))}
    </dl>
  </div>
);

/** Whole number with minus and plus buttons; `value` and `onChange` use the input's text. */
export const QuantityStepper = ({ id, name, value, onChange, min = 1, hasError = false }) => {
  const { t } = useTranslation();
  const current = Number.parseInt(value, 10);
  const step = (delta) => onChange(String(Math.max(min, (Number.isFinite(current) ? current : min) + delta)));
  const button = `flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-text-primary hover:bg-background-tertiary disabled:opacity-40 ${FOCUS}`;
  return (
    <span
      className={`flex h-14 items-center rounded-md border bg-background-primary px-1.5 ${hasError ? 'border-status-error' : 'border-border'}`}
    >
      <button
        type="button"
        onClick={() => step(-1)}
        disabled={current <= min}
        aria-label={t('decrease', 'Azalt')}
        className={button}
      >
        <Minus className="h-5 w-5" strokeWidth={1.5} aria-hidden />
      </button>
      <input
        id={id}
        type="number"
        name={name}
        min={min}
        step="1"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`h-10 w-full min-w-0 rounded bg-transparent text-center text-lg font-bold tabular-nums text-text-primary [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none ${FOCUS}`}
      />
      <button type="button" onClick={() => step(1)} aria-label={t('increase', 'Artır')} className={button}>
        <Plus className="h-5 w-5" strokeWidth={1.5} aria-hidden />
      </button>
    </span>
  );
};
