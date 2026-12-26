import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import Alert from '../../../common/components/ui/Alert.jsx';
import Button from '../../../common/components/ui/Button.jsx';
import Skeleton from '../../../common/components/ui/Skeleton.jsx';
import {
  ChoicePills,
  FieldError,
  FieldLabel,
  FormSection,
  UnitInput,
  YesNoRow,
} from '../../../common/components/forms/FormPrimitives.jsx';
import { inputError, inputNormal } from '../../../common/components/forms/inputStyles.js';
import DamageMapField from './DamageMapField.jsx';
import { isEmptyAttributeValue, listingLevelDefinitions, valueOptions } from './attributeValues.js';

/**
 * Form section for `listing.attributes`. The section config supplies `definitionsQuery(ctx)` (React Query
 * options returning attribute definitions); answers are kept in `formData.attributes`.
 */
const ListingAttributeSection = ({ id, section, ctx, title, description }) => {
  const { t } = useTranslation();
  const query = useQuery(section.definitionsQuery(ctx));
  // `excludeKeys(ctx)` hides definitions that do not apply right now (e.g. rent-only answers on a sale listing).
  const excluded = typeof section.excludeKeys === 'function' ? section.excludeKeys(ctx) : [];
  const definitions = listingLevelDefinitions(query.data).filter((d) => !excluded.includes(d.key));
  const attributes = ctx.formData?.attributes || {};
  const errors = ctx.errors || {};

  const setAttribute = (key, value) => {
    const next = { ...attributes };
    if (isEmptyAttributeValue(value)) delete next[key];
    else next[key] = value;
    ctx.setValue('attributes', next);
  };

  if (!query.isLoading && !query.isError && definitions.length === 0) return null;

  const renderInput = (def) => {
    const value = attributes[def.key];
    const error = errors[`attributes.${def.key}`];
    if (def.dataType === 'ENUM_MAP') {
      return (
        <div key={def.key} data-field={`attributes.${def.key}`} className="sm:col-span-2">
          <DamageMapField definition={def} value={value} label={def.label} onChange={(v) => setAttribute(def.key, v)} />
          <FieldError error={error} />
        </div>
      );
    }
    if (def.dataType === 'ENUM' || def.dataType === 'MULTI_ENUM') {
      const multiple = def.dataType === 'MULTI_ENUM';
      return (
        <div key={def.key} data-field={`attributes.${def.key}`} className="sm:col-span-2">
          <ChoicePills
            label={def.label}
            options={valueOptions(def)}
            multiple={multiple}
            optional
            showOptional={false}
            value={value ?? (multiple ? [] : '')}
            onChange={(v) => setAttribute(def.key, v)}
          />
          <FieldError error={error} />
        </div>
      );
    }
    const numeric = def.dataType === 'INTEGER' || def.dataType === 'DECIMAL';
    const type = numeric ? 'number' : def.dataType === 'DATE' ? 'date' : 'text';
    return (
      <div key={def.key} data-field={`attributes.${def.key}`}>
        <FieldLabel htmlFor={`attr-${def.key}`}>{def.label}</FieldLabel>
        <UnitInput
          id={`attr-${def.key}`}
          type={type}
          unit={def.unit}
          value={value ?? ''}
          min={def.min ?? undefined}
          max={def.max ?? undefined}
          step={def.dataType === 'DECIMAL' ? 'any' : numeric ? 1 : undefined}
          onChange={(e) => {
            const raw = e.target.value;
            if (!numeric) return setAttribute(def.key, raw);
            const n = raw === '' ? null : Number(raw);
            return setAttribute(def.key, Number.isFinite(n) ? n : null);
          }}
          className={`${error ? inputError : inputNormal} tabular-nums`}
        />
        <FieldError error={error} />
      </div>
    );
  };

  const questions = definitions.filter((d) => d.dataType === 'BOOLEAN');
  const inputs = definitions.filter((d) => d.dataType !== 'BOOLEAN');

  return (
    <FormSection id={id} title={title} description={description}>
      {query.isLoading && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      )}
      {query.isError && (
        <Alert
          message={t('additional_info_failed_load', 'Ek bilgiler yüklenemedi.')}
          action={
            <Button variant="secondary" size="sm" onClick={() => query.refetch()}>
              {t('retry', 'Tekrar dene')}
            </Button>
          }
        />
      )}
      {!query.isLoading && !query.isError && (
        <>
          {inputs.length > 0 && (
            <div className="grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2">{inputs.map(renderInput)}</div>
          )}
          {questions.length > 0 && (
            <div className="divide-y divide-border-light">
              {questions.map((def) => (
                <div key={def.key} data-field={`attributes.${def.key}`}>
                  <YesNoRow
                    label={def.label}
                    value={attributes[def.key] ?? null}
                    onChange={(v) => setAttribute(def.key, v)}
                  />
                  <FieldError error={errors[`attributes.${def.key}`]} />
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </FormSection>
  );
};

export default ListingAttributeSection;
