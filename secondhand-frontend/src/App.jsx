import { lazy, Suspense } from 'react';
import { BrowserRouter as Router } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './auth/AuthProvider.jsx';
import { NotificationProvider } from './notification/NotificationProvider.jsx';
import { InAppNotificationProvider } from './notification/InAppNotificationProvider.jsx';
import { ComparisonProvider } from './comparison/contexts/ComparisonProvider.jsx';
import ErrorBoundary from './common/components/ErrorBoundary.jsx';
import AppRoutes from './common/routes/AppRoutes';
import ScrollManager from './common/routes/ScrollManager.jsx';
import { MINUTE_MS } from './common/constants/time.js';

const CompareFloatingBar = lazy(() => import('./comparison/components/CompareFloatingBar.jsx'));
const CompareModal = lazy(() => import('./comparison/components/CompareModal.jsx'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      staleTime: 5 * MINUTE_MS,
    },
    // The default queues a mutation while offline and sends it on reconnect; a payment must fail instead.
    mutations: {
      networkMode: 'always',
    },
  },
});

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <Router>
          <ScrollManager />
          <AuthProvider>
            <NotificationProvider>
              <InAppNotificationProvider>
                <ComparisonProvider>
                  <div className="App">
                    <AppRoutes />
                    <Suspense fallback={null}>
                      <CompareFloatingBar />
                      <CompareModal />
                    </Suspense>
                  </div>
                </ComparisonProvider>
              </InAppNotificationProvider>
            </NotificationProvider>
          </AuthProvider>
        </Router>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
