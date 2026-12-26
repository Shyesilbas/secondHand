import { fieldLabel } from '../config/listingFormCopy.js';
import { resolveEnumLabel, toDisplayText } from './listingDisplayFormat.js';

/** Reads a field definition of a vertical's `formSchema` against the form context (`enums`, `formData`, ...). */

const isOn = (rule, ctx, fallback) => (typeof rule === 'function' ? Boolean(rule(ctx)) : fallback);

export const isVisible = (item, ctx) => isOn(item.visibleWhen, ctx, true);
export const isRequired = (field, ctx) => Boolean(field.required) || isOn(field.requiredWhen, ctx, false);
export const isDisabled = (field, ctx) => isOn(field.disabledWhen, ctx, Boolean(field.disabled));
/** Filled from the catalog: shown as a fact, not as an input. */
export const isLockedByCatalog = (field, ctx) => isOn(field.lockedWhen, ctx, false);

/** DOM id of a form section, used by the section links of the edit page. */
export const detailSectionId = (section) => `listing-form-${section.id || section.title}`;

const optionValue = (option) => option?.id ?? option?.value;

export const fieldOptions = (field, ctx) =>
  (typeof field.getOptions === 'function' ? field.getOptions(ctx) : null) ?? ctx.enums?.[field.enumKey] ?? [];

/** Label of a chosen option. Never the raw id: an unresolved value is left out. */
export const optionLabelFor = (field, value, ctx) => {
  const option = fieldOptions(field, ctx).find((o) => String(optionValue(o) ?? '') === String(value));
  return option?.label || option?.name || resolveEnumLabel(ctx.enums, field.enumKey, value) || '';
};

/** Splits the unit off a number field's label: "Pil kapasitesi (mAh)" -> { label, unit }. */
export const labelWithUnit = (field) => {
  const text = fieldLabel(field);
  const match = field.type === 'number' ? /^(.+?) \(([^()]+)\)$/.exec(text) : null;
  return match ? { label: match[1], unit: match[2] } : { label: text, unit: '' };
};

/** One answered field as `{ label, value }`, or null when there is nothing to show. */
export const fieldFact = (field, ctx, t) => {
  const raw = ctx.formData?.[field.name];
  if (raw == null || raw === '') return null;
  const { label, unit } = labelWithUnit(field);
  let value;
  if (typeof raw === 'boolean') value = raw ? t('yes', 'Evet') : t('no', 'Hayır');
  else if (field.type === 'enum' || field.type === 'searchable') {
    value = optionLabelFor(field, raw, ctx) || (field.getOptions ? '' : toDisplayText(raw, ctx.enums, field.enumKey));
  } else value = toDisplayText(raw, ctx.enums, field.enumKey);
  if (!value) return null;
  return { label, value: unit ? `${value} ${unit}` : value };
};

/** Scrolls to a field and focuses it; `key` is an error key of the form. */
export const scrollToField = (key) => {
  const name = CSS.escape(key);
  const element = document.querySelector(`[data-field="${name}"], [name="${name}"]`);
  if (!element) return;
  element.scrollIntoView({ behavior: 'smooth', block: 'center' });
  const target = element.matches('input, select, textarea')
    ? element
    : element.querySelector('input, select, textarea, button');
  target?.focus({ preventScroll: true });
};
