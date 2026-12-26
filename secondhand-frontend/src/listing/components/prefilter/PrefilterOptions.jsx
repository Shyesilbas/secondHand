import { Check, ChevronRight } from 'lucide-react';
import { Chip } from '../../../common/components/forms/FormPrimitives.jsx';
import { CONTENT_LOCALE } from '../../../common/utils/locale.js';
import { optionId, optionLabel } from '../../utils/prefilterSelection.js';

// Few options are rows, a screenful is pills, a long list is columns under letters.
const ROWS_MAX = 6;
const LETTERS_MIN = 40;
// Letter groups only help when they hold several options each.
const MIN_AVG_GROUP_SIZE = 2;
// A longer letter group may continue in the next column.
const KEEP_TOGETHER_MAX = 12;
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus';

const groupByLetter = (options) => {
  const groups = new Map();
  options.forEach((option) => {
    const first = optionLabel(option).trim().charAt(0).toLocaleUpperCase(CONTENT_LOCALE);
    const letter = /^[A-ZÇĞİÖŞÜ]$/.test(first) ? first : '#';
    if (!groups.has(letter)) groups.set(letter, []);
    groups.get(letter).push(option);
  });
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b, CONTENT_LOCALE));
};

/** Options of one category question; `total` is the count before searching, so typing does not change the layout. */
const PrefilterOptions = ({ options, total, selectedValue, onPick }) => {
  const isSelected = (option) => String(optionId(option)) === String(selectedValue);

  if (total <= ROWS_MAX) {
    return (
      <ul className="divide-y divide-border-light">
        {options.map((option) => (
          <li key={optionId(option)}>
            <button
              type="button"
              aria-pressed={isSelected(option)}
              onClick={() => onPick(optionId(option))}
              className={`group flex min-h-20 w-full items-center gap-5 rounded py-4 text-left ${FOCUS}`}
            >
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-semibold tracking-tight text-text-primary">
                  {optionLabel(option)}
                </span>
                {option.description && (
                  <span className="mt-0.5 block text-sm text-text-tertiary">{option.description}</span>
                )}
              </span>
              {isSelected(option) ? (
                <Check className="h-6 w-6 shrink-0 text-accent-teal" strokeWidth={2} aria-hidden />
              ) : (
                <ChevronRight className="h-5 w-5 shrink-0 text-text-tertiary" strokeWidth={1.5} aria-hidden />
              )}
            </button>
          </li>
        ))}
      </ul>
    );
  }

  const groups = total >= LETTERS_MIN ? groupByLetter(options) : [];
  if (groups.length && groups.length * MIN_AVG_GROUP_SIZE <= options.length) {
    return (
      <div className="gap-x-8 sm:columns-2 xl:columns-3">
        {groups.map(([letter, items]) => (
          <section
            key={letter}
            aria-label={letter}
            className={`pb-5 ${items.length <= KEEP_TOGETHER_MAX ? 'break-inside-avoid' : ''}`}
          >
            <h2 className="text-base font-semibold text-text-tertiary">{letter}</h2>
            <ul>
              {items.map((option) => (
                <li key={optionId(option)}>
                  <button
                    type="button"
                    aria-pressed={isSelected(option)}
                    onClick={() => onPick(optionId(option))}
                    className={`flex min-h-10 w-full items-center justify-between gap-2 rounded text-left text-base hover:text-text-link ${FOCUS} ${isSelected(option) ? 'font-bold text-accent-teal-800' : 'font-semibold text-text-primary'}`}
                  >
                    <span className="min-w-0 break-words">{optionLabel(option)}</span>
                    {isSelected(option) && <Check className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden />}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    );
  }

  return (
    <ul className="flex flex-wrap gap-2.5">
      {options.map((option) => (
        <li key={optionId(option)} className="max-w-full">
          <Chip selected={isSelected(option)} onClick={() => onPick(optionId(option))}>
            {isSelected(option) && <Check className="h-4 w-4 shrink-0" strokeWidth={2.5} aria-hidden />}
            {optionLabel(option)}
          </Chip>
        </li>
      ))}
    </ul>
  );
};

export default PrefilterOptions;
