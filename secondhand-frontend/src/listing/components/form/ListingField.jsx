import { useTranslation } from 'react-i18next';
import EnumDropdown from '../../../common/components/ui/EnumDropdown.jsx';
import SearchableDropdown from '../../../common/components/ui/SearchableDropdown.jsx';
import {
  ChoicePills,
  FieldError,
  FieldLabel,
  SwitchRow,
  UnitInput,
} from '../../../common/components/forms/FormPrimitives.jsx';
import { inputError, inputNormal } from '../../../common/components/forms/inputStyles.js';
import { formText } from '../../config/listingFormCopy.js';
import { fieldOptions, isDisabled, isRequired, labelWithUnit } from '../../utils/formFields.js';
import { optionId, optionLabel } from '../../utils/prefilterSelection.js';

// Up to this many options are shown at once; longer lists stay a dropdown.
const PILLS_MAX = 8;
const INPUT_TYPES = { number: 'number', date: 'date' };

/** One field of a `details` step, drawn from its definition in the vertical's config. */
const ListingField = ({ field, ctx }) => {
  const { t } = useTranslation();
  const value = ctx.formData?.[field.name];
  const error = ctx.errors?.[field.name];
  const optional = !isRequired(field, ctx);
  const disabled = isDisabled(field, ctx);
  const { label, unit } = labelWithUnit(field);
  const hint = formText(
    (typeof field.getDescription === 'function' ? field.getDescription(ctx) : null) || field.description,
  );
  const id = `listing-field-${field.name}`;
  const change = (next) =>
    typeof field.onChange === 'function' ? field.onChange({ value: next, ctx }) : ctx.setValue(field.name, next);

  let control;
  let wide = Boolean(field.fullWidth);
  let ownsHint = false;

  if (field.type === 'toggle') {
    ownsHint = true;
    control = (
      <SwitchRow name={field.name} label={label} description={hint} checked={Boolean(value)} onChange={change} />
    );
  } else if (field.type === 'enum' || field.type === 'searchable') {
    const options = fieldOptions(field, ctx);
    const dropdownLabel = optional ? `${label} (${t('field_optional', 'isteğe bağlı')})` : label;
    if (!disabled && options.length > 0 && options.length <= PILLS_MAX) {
      wide = true;
      ownsHint = true;
      control = (
        <ChoicePills
          label={label}
          note={hint}
          optional={optional}
          value={value}
          options={options.map((option) => ({ value: optionId(option), label: optionLabel(option) }))}
          onChange={change}
        />
      );
    } else if (field.type === 'enum') {
      control = (
        <EnumDropdown
          label={dropdownLabel}
          enumKey={field.enumKey}
          value={value}
          onChange={change}
          options={options}
          disabled={disabled}
          usePortal
        />
      );
    } else {
      control = (
        <SearchableDropdown
          label={dropdownLabel}
          options={options}
          disabled={disabled}
          selectedValues={value ? [value] : []}
          onSelectionChange={(values) => change(values?.[0] ?? '')}
          placeholder={field.placeholder || t('select', 'Seç')}
          searchPlaceholder={field.searchPlaceholder || t('search', 'Arama')}
          multiple={false}
          usePortal
        />
      );
    }
  } else if (field.type === 'textarea') {
    control = (
      <>
        <FieldLabel htmlFor={id} optional={optional}>
          {label}
        </FieldLabel>
        <textarea
          id={id}
          name={field.name}
          value={value || ''}
          onChange={ctx.onInputChange}
          rows={field.rows || 3}
          placeholder={field.placeholder || ''}
          className={`${error ? inputError : inputNormal} resize-none`}
        />
      </>
    );
  } else {
    control = (
      <>
        <FieldLabel htmlFor={id} optional={optional}>
          {label}
        </FieldLabel>
        <UnitInput
          id={id}
          type={INPUT_TYPES[field.type] || 'text'}
          unit={unit}
          name={field.name}
          value={value ?? ''}
          onChange={ctx.onInputChange}
          min={field.min}
          max={field.max}
          step={field.step}
          placeholder={field.placeholder || ''}
          disabled={disabled}
          className={`${error ? inputError : inputNormal} disabled:cursor-not-allowed disabled:bg-background-tertiary`}
        />
      </>
    );
  }

  return (
    <div data-field={field.name} className={wide ? 'sm:col-span-2' : undefined}>
      {control}
      {hint && !ownsHint && <p className="mt-1 text-sm text-text-tertiary">{hint}</p>}
      <FieldError error={error} />
    </div>
  );
};

export default ListingField;
