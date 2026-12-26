import { ChevronRight } from 'lucide-react';
import { LISTING_TYPE_META } from '../../config/listingTypeMeta.js';

/** First screen of the category flow: one plain row per listing type, all visible without scrolling. */
const CategoryTiles = ({ categories, onPick }) => (
  <ul className="grid grid-cols-1 gap-x-10 border-t border-border-light sm:grid-cols-2">
    {categories.map((category) => {
      const Icon = LISTING_TYPE_META[category.value].icon;
      return (
        <li key={category.value} className="border-b border-border-light">
          <button
            type="button"
            onClick={() => onPick(category.value)}
            className="group flex w-full items-center gap-4 rounded py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            <Icon className="h-6 w-6 shrink-0 text-text-secondary" strokeWidth={1.5} aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold text-text-primary group-hover:underline">
                {category.label}
              </span>
              <span className="block text-sm text-text-tertiary">{category.description}</span>
            </span>
            <ChevronRight
              className="h-5 w-5 shrink-0 text-text-tertiary transition-colors duration-150 group-hover:text-text-primary"
              strokeWidth={1.5}
              aria-hidden
            />
          </button>
        </li>
      );
    })}
  </ul>
);

export default CategoryTiles;
