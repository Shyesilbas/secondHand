import { useTranslation } from 'react-i18next';
import { useEnums } from '../../../common/hooks/useEnums.js';
const FilterChipGroup = ({ label, enumKey, value = [], onChange, multiple = true, options = null, maxChips = 999 }) => {
  const { t } = useTranslation();
  const { enums } = useEnums();
  const list = options ?? (enums?.[enumKey] || []);
  const selectedIds = Array.isArray(value) ? value : value ? [value] : [];
  const getOptionValue = (o) => o?.id ?? o?.value ?? o?.name;
  const getOptionLabel = (o) => o?.label ?? o?.name ?? String(getOptionValue(o) ?? '');
  const handleToggle = (id) => {
    if (multiple) {
      const next = selectedIds.includes(id) ? selectedIds.filter((v) => v !== id) : [...selectedIds, id];
      onChange(next);
    } else {
      onChange(selectedIds.includes(id) ? [] : [id]);
    }
  };
  const handleClear = () => onChange([]);
  if (!list?.length) return null;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-sm font-medium text-text-secondary">{label}</label>
        {selectedIds.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="text-sm text-text-tertiary hover:text-text-secondary font-medium transition-colors"
          >
            {t('clear')}
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {list.slice(0, maxChips).map((opt) => {
          const id = getOptionValue(opt);
          const isSelected = selectedIds.includes(id);
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleToggle(id)}
              className={`inline-flex items-center px-3 py-1.5 rounded-full text-sm font-medium transition-colors duration-150 ${isSelected ? 'bg-text-primary text-background-primary' : 'bg-background-tertiary text-text-secondary hover:bg-secondary-200 hover:text-text-primary'}`}
            >
              {getOptionLabel(opt)}
            </button>
          );
        })}
      </div>
    </div>
  );
};
export default FilterChipGroup;
