import { useTranslation } from 'react-i18next';

// Top view of the car, front on the left; part keys and values are those of `damageMap` in vehicle.json.
const PARTS = {
  frontBumper: [8, 58, 34, 134],
  hood: [50, 68, 112, 114],
  roof: [214, 76, 150, 98],
  trunkLid: [416, 68, 92, 114],
  rearBumper: [516, 58, 34, 134],
  frontRightFender: [56, 12, 110, 44],
  frontRightDoor: [174, 12, 104, 44],
  rearRightDoor: [286, 12, 96, 44],
  rearRightFender: [390, 12, 112, 44],
  frontLeftFender: [56, 194, 110, 44],
  frontLeftDoor: [174, 194, 104, 44],
  rearLeftDoor: [286, 194, 96, 44],
  rearLeftFender: [390, 194, 112, 44],
};
const WHEELS = [
  [84, 2],
  [418, 2],
  [84, 234],
  [418, 234],
];

// The letter repeats the color, so the map also reads without color.
const TONES = {
  ORIGINAL: {
    shape: 'fill-status-success-bg',
    text: 'fill-status-success-text',
    swatch: 'bg-status-success-bg text-status-success-text',
  },
  LOCAL_PAINTED: {
    shape: 'fill-status-warning-border',
    text: 'fill-text-primary',
    swatch: 'bg-status-warning-border text-text-primary',
  },
  PAINTED: { shape: 'fill-accent-amber', text: 'fill-secondary-900', swatch: 'bg-accent-amber text-secondary-900' },
  CHANGED: { shape: 'fill-status-error', text: 'fill-white', swatch: 'bg-status-error text-white' },
};
const EMPTY = { shape: 'fill-background-primary', text: 'fill-text-primary', swatch: 'bg-background-primary' };

/** Whether the picture can show this definition; other parts or values use the plain list. */
// eslint-disable-next-line react-refresh/only-export-components
export const canDrawDamageMap = (parts, choices) =>
  parts.length > 0 && parts.every((part) => PARTS[part.value]) && choices.every((choice) => TONES[choice.value]);

const CarDamageMap = ({ parts, choices, value, selected, onSelect }) => {
  const { t } = useTranslation();
  const letterOf = (choice) => choice.label.charAt(0);
  const choiceOf = (part) => choices.find((choice) => choice.value === value[part.value]);
  const onKeyDown = (event, part) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onSelect(part);
  };

  return (
    <div>
      <div className="mx-auto max-w-2xl">
        <div className="mb-1.5 flex justify-between text-sm font-bold text-text-primary" aria-hidden>
          <span>{t('damage_front', 'Ön')}</span>
          <span>{t('damage_rear', 'Arka')}</span>
        </div>
        <svg
          viewBox="0 0 558 250"
          className="block h-auto w-full"
          role="group"
          aria-label={t('damage_map_label', 'Aracın üstten görünüşü')}
        >
          <rect x="26" y="34" width="506" height="182" rx="64" className="fill-secondary-200" />
          {WHEELS.map(([x, y]) => (
            <rect key={`${x}-${y}`} x={x} y={y} width="56" height="14" rx="6" className="fill-text-secondary" />
          ))}
          {parts.map((part) => {
            const [x, y, width, height] = PARTS[part.value];
            const choice = choiceOf(part);
            const tone = TONES[choice?.value] || EMPTY;
            const active = part.value === selected;
            return (
              <g
                key={part.value}
                role="button"
                tabIndex={0}
                aria-pressed={active}
                aria-label={`${part.label}: ${choice?.label || t('damage_unmarked', 'İşaretlenmedi')}`}
                onClick={() => onSelect(part.value)}
                onKeyDown={(event) => onKeyDown(event, part.value)}
                className="group cursor-pointer outline-none"
              >
                <rect
                  x={x}
                  y={y}
                  width={width}
                  height={height}
                  rx="14"
                  strokeWidth={active ? 4 : 1.5}
                  className={`${tone.shape} transition-colors duration-150 group-focus-visible:stroke-border-focus ${active ? 'stroke-border-focus' : 'stroke-border-dark'}`}
                />
                {choice && (
                  <text
                    x={x + width / 2}
                    y={y + height / 2 + 8}
                    textAnchor="middle"
                    fontSize="22"
                    className={`font-semibold ${tone.text}`}
                    aria-hidden
                  >
                    {letterOf(choice)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-text-secondary" aria-hidden>
        {[...choices, { value: '', label: t('damage_unmarked', 'İşaretlenmedi') }].map((choice) => (
          <li key={choice.value} className="flex items-center gap-2">
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-sm border border-border-dark text-xs font-semibold ${(TONES[choice.value] || EMPTY).swatch}`}
            >
              {choice.value && letterOf(choice)}
            </span>
            {choice.label}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default CarDamageMap;
