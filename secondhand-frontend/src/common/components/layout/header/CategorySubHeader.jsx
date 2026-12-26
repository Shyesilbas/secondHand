import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { ROUTES } from '../../../constants/routes.js';
import { getListingTypeOptions, readListingCategory } from '../../../../listing/config/listingTypeMeta.js';
import { useListingData } from '../../../../listing/hooks/useListingData.js';
import PageContainer from '../PageContainer.jsx';
import { getDetailListingId, hasCategoryBar } from './headerMenuConfig.js';

const ALL_LISTINGS = 'ALL';

const ITEM =
  'inline-flex h-full items-center whitespace-nowrap border-b-2 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus';

/**
 * Category links under the header on the home, listings and listing detail pages. A category opens its narrowing
 * questions (`ListingsPrefilterPage`), "all listings" the plain list; checkout, inbox and account
 * pages have no use for them. From `lg` up the bar (3rem high) stays under the 4rem header, so whatever sticks
 * below both uses `top-28` or more. On smaller screens it scrolls away and leaves the room to the page.
 */
const CategorySubHeader = () => {
  const { t } = useTranslation();
  const { pathname, search } = useLocation();
  const listRef = useRef(null);

  const listingId = getDetailListingId(pathname);
  // Reads the listing the detail page has loaded; this bar never requests one itself.
  const { listing } = useListingData(listingId, false);

  const onListings = pathname === ROUTES.LISTINGS;
  const visible = hasCategoryBar(pathname);
  let active = null;
  if (onListings) active = readListingCategory(new URLSearchParams(search)) ?? ALL_LISTINGS;
  else if (listingId) active = listing?.type ?? null;

  // On a narrow screen the current category can be outside the visible part of the row.
  useEffect(() => {
    const list = listRef.current;
    const current = list?.querySelector('[aria-current]');
    if (current) list.scrollTo({ left: current.offsetLeft - (list.clientWidth - current.offsetWidth) / 2 });
  }, [active, visible]);

  if (!visible) return null;

  // "All listings" on the listings page keeps the path, so the route scroll handling leaves the page where it is.
  const startAtTop = (e) => {
    if (onListings && !e.metaKey && !e.ctrlKey && !e.shiftKey) window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const items = [
    { value: ALL_LISTINGS, to: ROUTES.LISTINGS, label: t('all_listings', 'Tüm ilanlar') },
    ...getListingTypeOptions().map(({ value, label }) => ({
      value,
      to: ROUTES.LISTINGS_PREFILTER_CATEGORY(value),
      label: t(`category_${value.toLowerCase()}`, label),
    })),
  ];

  return (
    <nav
      className="h-12 shrink-0 border-b border-border-light bg-background-page lg:sticky lg:top-16 lg:z-40"
      aria-label={t('categories', 'Kategoriler')}
    >
      <PageContainer className="h-full">
        <ul ref={listRef} className="relative flex h-full gap-7 overflow-x-auto [scrollbar-width:none]">
          {items.map(({ value, to, label }) => {
            const isActive = active === value;
            return (
              <li key={value} className="shrink-0">
                <Link
                  to={to}
                  onClick={value === ALL_LISTINGS ? startAtTop : undefined}
                  aria-current={isActive ? (onListings ? 'page' : 'true') : undefined}
                  className={`${ITEM} ${
                    isActive
                      ? 'border-primary text-text-primary'
                      : 'border-transparent text-text-secondary hover:border-border hover:text-text-primary'
                  }`}
                >
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </PageContainer>
    </nav>
  );
};

export default CategorySubHeader;
