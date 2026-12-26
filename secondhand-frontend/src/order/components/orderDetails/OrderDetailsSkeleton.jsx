import { Skeleton } from '../../../common/components/ui/index.js';

export const OrderDetailsSkeleton = () => (
  <div aria-busy="true">
    <Skeleton className="h-5 w-28" />
    <Skeleton className="mt-4 h-9 w-80 max-w-full" />
    <Skeleton className="mt-3 h-5 w-64 max-w-full" />
    <div className="mt-8 space-y-8 rounded-lg border border-border-light bg-background-primary p-6 sm:p-10">
      <Skeleton className="h-10 w-72 max-w-full" />
      <Skeleton className="h-2 w-full" />
    </div>
    <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
      <div className="space-y-5 lg:col-span-7">
        <Skeleton className="h-7 w-40" />
        <div className="flex gap-6">
          <Skeleton className="h-24 w-24 shrink-0 rounded-lg sm:h-32 sm:w-32" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-5 w-1/3" />
          </div>
        </div>
      </div>
      <div className="space-y-4 lg:col-span-5">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    </div>
  </div>
);
