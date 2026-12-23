import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import RouteLoader from './RouteLoader.jsx';

/** Outlet for lazy pages: the layout around it stays on screen while the page chunk loads. */
const LazyOutlet = () => (
  <Suspense fallback={<RouteLoader />}>
    <Outlet />
  </Suspense>
);

export default LazyOutlet;
