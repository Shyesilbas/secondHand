import { Link } from 'react-router-dom';
import PageContainer from '../../common/components/layout/PageContainer.jsx';
import { SkeletonGrid } from '../../common/components/ui/Skeleton.jsx';
import { LISTING_GRID_GAP, LISTING_ROW_COLUMNS } from '../../listing/components/listingGridLayout.js';
import { HOME_GRID_SIZE } from './homeLayout.js';

/** Home page section: title, optional one-line description, optional controls and "see all" link. */
const HomeSection = ({ title, description, linkTo, linkLabel, actions, children }) => (
  <section>
    <PageContainer>
      <div className="mb-6 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight text-text-primary">{title}</h2>
          {description && <p className="mt-1 text-sm text-text-secondary">{description}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {actions}
          {linkTo && (
            <Link
              to={linkTo}
              className="inline-flex shrink-0 items-center gap-1 text-base font-semibold text-text-link transition-colors duration-150 hover:text-text-linkHover"
            >
              {linkLabel}
            </Link>
          )}
        </div>
      </div>
      {children}
    </PageContainer>
  </section>
);

HomeSection.Skeleton = function HomeGridSkeleton() {
  return <SkeletonGrid count={HOME_GRID_SIZE} columns={LISTING_ROW_COLUMNS} gap={LISTING_GRID_GAP} />;
};

export default HomeSection;
