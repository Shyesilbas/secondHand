import { useTranslation } from 'react-i18next';
import EnumDropdown from '../../../common/components/ui/EnumDropdown.jsx';
import FilterChipGroup from './FilterChipGroup.jsx';
import { Chip } from '../../../common/components/forms/FormPrimitives.jsx';
import { inputNormal } from '../../../common/components/forms/inputStyles.js';
import { getMinKey, getMaxKey } from '../../filters/filterRangeKeys.js';
import { detailLabel } from '../../config/listingFormCopy.js';
const FilterRenderer = ({ config, filters, onChange, enums }) => {
  const { t } = useTranslation();
  if (!config || !config.getFields) return null;
  const fields = config.getFields();
  const handleNumericChange = (field, value, type = 'int') => {
    const numericValue = value === '' ? null : type === 'float' ? parseFloat(value) : parseInt(value);
    onChange(field, numericValue);
  };
  const renderField = (field) => {
    switch (field.type) {
      case 'enum': {
        // Optional `getOptions(filters, enums)` narrows the enum list (e.g. body types of the selected vehicle types).
        const options = typeof field.getOptions === 'function' ? field.getOptions(filters, enums) : null;
        if (field.displayAs === 'chips') {
          return (
            <FilterChipGroup
              key={field.key}
              label={detailLabel(field.label)}
              enumKey={field.enumKey}
              options={options}
              value={filters[field.key] || []}
              onChange={(v) => onChange(field.key, v)}
              multiple={field.multiple}
            />
          );
        }
        return (
          <div key={field.key} className="space-y-1.5">
            <EnumDropdown
              label={detailLabel(field.label)}
              enumKey={field.enumKey}
              options={options}
              value={filters[field.key] || []}
              onChange={(v) => onChange(field.key, v)}
              multiple={field.multiple}
              className="w-full"
              usePortal={true}
            />
          </div>
        );
      }
      case 'numericRange': {
        const minKey = getMinKey(field.key);
        const maxKey = getMaxKey(field.key);
        return (
          <div key={field.key} className="space-y-2 min-w-0">
            <label className="text-sm font-medium text-text-secondary">{detailLabel(field.label)}</label>
            <div className="flex items-center gap-2 min-w-0">
              <input
                type="number"
                min={field.min}
                max={field.max}
                step={field.step}
                value={filters[minKey] ?? ''}
                onChange={(e) => handleNumericChange(minKey, e.target.value)}
                placeholder={t('min')}
                className={`${inputNormal} min-w-0`}
              />
              <span className="flex-shrink-0 text-secondary-300 text-sm font-medium">–</span>
              <input
                type="number"
                min={field.min}
                max={field.max}
                step={field.step}
                value={filters[maxKey] ?? ''}
                onChange={(e) => handleNumericChange(maxKey, e.target.value)}
                placeholder={t('max')}
                className={`${inputNormal} min-w-0`}
              />
            </div>
          </div>
        );
      }
      case 'dateRange': {
        const minDateKey = getMinKey(field.key);
        const maxDateKey = getMaxKey(field.key);
        return (
          <div key={field.key} className="space-y-2">
            <label className="text-sm font-medium text-text-secondary">{detailLabel(field.label)}</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={filters[minDateKey] ?? ''}
                onChange={(e) => onChange(minDateKey, e.target.value)}
                className={inputNormal}
              />
              <input
                type="date"
                value={filters[maxDateKey] ?? ''}
                onChange={(e) => onChange(maxDateKey, e.target.value)}
                className={inputNormal}
              />
            </div>
          </div>
        );
      }
      case 'text':
        return (
          <div key={field.key} className="space-y-1.5">
            <label className="text-sm font-medium text-text-secondary">{detailLabel(field.label)}</label>
            <input
              type="text"
              value={filters[field.key] ?? ''}
              onChange={(e) => onChange(field.key, e.target.value)}
              placeholder={field.placeholder}
              className={inputNormal}
            />
          </div>
        );
      case 'boolean': {
        const val = filters[field.key];
        return (
          <div key={field.key} className="space-y-1.5 min-w-0">
            <label className="text-sm font-medium text-text-secondary block">{detailLabel(field.label)}</label>
            <div className="flex flex-wrap gap-2">
              {[
                {
                  label: t('filter_any', 'Tümü'),
                  value: null,
                },
                {
                  label: t('yes', 'Evet'),
                  value: true,
                },
                {
                  label: t('no', 'Hayır'),
                  value: false,
                },
              ].map((opt) => {
                return (
                  <Chip
                    key={opt.label}
                    selected={(val ?? null) === opt.value}
                    onClick={() => onChange(field.key, opt.value)}
                  >
                    {opt.label}
                  </Chip>
                );
              })}
            </div>
          </div>
        );
      }
      default:
        return null;
    }
  };
  return (
    <div className="space-y-1">
      <div className="space-y-2">
        {fields.map((field) => {
          if (typeof field.visibleWhen === 'function' && !field.visibleWhen(filters, enums)) {
            return null;
          }
          return (
            <div key={field.key} className="py-2 first:pt-0">
              {renderField(field)}
            </div>
          );
        })}
      </div>
    </div>
  );
};
export default FilterRenderer;
