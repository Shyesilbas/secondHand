const Skeleton = ({ className = '' }) => <div className={`animate-pulse rounded bg-secondary-200 ${className}`} />;

// Mirrors ListingCard geometry (square photo, price, title, meta) so grids do not jump on load.
export const SkeletonCard = () => (
  <div className="flex flex-col gap-2.5">
    <Skeleton className="aspect-square w-full rounded-lg" />
    <div className="space-y-2">
      <Skeleton className="h-5 w-1/2" />
      <Skeleton className="h-5 w-full" />
      <Skeleton className="h-4 w-1/3" />
    </div>
  </div>
);

export const SkeletonList = ({ rows = 3 }) => (
  <div className="divide-y divide-border-light">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={`skeleton-row-${i}`} className="flex items-center gap-3 py-3.5">
        <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      </div>
    ))}
  </div>
);

export const SkeletonGrid = ({ count = 4, columns = 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4', gap = 'gap-4' }) => (
  <div className={`grid ${columns} ${gap}`}>
    {Array.from({ length: count }).map((_, i) => (
      <SkeletonCard key={`skeleton-card-${i}`} />
    ))}
  </div>
);

export default Skeleton;
