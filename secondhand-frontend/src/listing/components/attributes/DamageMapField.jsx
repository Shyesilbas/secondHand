import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '../../../common/components/ui/Button.jsx';
import { ChoicePills } from '../../../common/components/forms/FormPrimitives.jsx';
import { CONTENT_LOCALE } from '../../../common/utils/locale.js';
import CarDamageMap, { canDrawDamageMap } from './CarDamageMap.jsx';
import { keyOptions, valueOptions } from './attributeValues.js';

/**
 * ENUM_MAP input (e.g. body parts -> Orijinal / Boyalı / Değişmiş). A part left unmarked is "not answered".
 * Car body parts are picked on a drawing; any other key set falls back to one row of choices per part.
 */
const DamageMapField = ({ definition, value, onChange, label }) => {
  const { t } = useTranslation();
  const parts = keyOptions(definition);
  const choices = valueOptions(definition);
  const current = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const [selected, setSelected] = useState(null);
  const selectedPart = parts.find((part) => part.value === selected);
  const drawn = canDrawDamageMap(parts, choices);

  const setPart = (part, choice) => {
    const next = { ...current };
    if (choice) next[part] = choice;
    else delete next[part];
    onChange(next);
  };

  const markRest = () => {
    onChange(Object.fromEntries(parts.map((part) => [part.value, current[part.value] ?? choices[0].value])));
  };

  const partChoice = (part) => (
    <ChoicePills
      key={part.value}
      label={part.label}
      options={choices}
      value={current[part.value]}
      optional
      showOptional={false}
      onChange={(choice) => setPart(part.value, choice)}
    />
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="text-sm font-semibold text-text-primary">
          {label}
          {drawn && (
            <span className="font-normal text-text-tertiary">
              {' '}
              {t('damage_pick_part', 'Parçaya dokun, durumunu seç')}
            </span>
          )}
        </p>
        <div className="flex items-center gap-1">
          {choices.length > 0 && Object.keys(current).length < parts.length && (
            <Button variant="ghost" size="sm" onClick={markRest}>
              {t('damage_mark_rest', {
                defaultValue: 'Kalanları {{choice}} işaretle',
                choice: choices[0].label.toLocaleLowerCase(CONTENT_LOCALE),
              })}
            </Button>
          )}
          {Object.keys(current).length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => onChange({})}>
              {t('orders_ui_clear', 'Temizle')}
            </Button>
          )}
        </div>
      </div>
      {drawn ? (
        <>
          <CarDamageMap parts={parts} choices={choices} value={current} selected={selected} onSelect={setSelected} />
          {selectedPart && partChoice(selectedPart)}
        </>
      ) : (
        parts.map(partChoice)
      )}
    </div>
  );
};

export default DamageMapField;
