import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import PageContainer from '../../common/components/layout/PageContainer.jsx';
import Skeleton from '../../common/components/ui/Skeleton.jsx';
import ErrorState from '../../common/components/ui/ErrorState.jsx';
import PageHeader from '../../common/components/ui/PageHeader.jsx';
import { LinkSwitch } from '../../common/components/ui/PillControls.jsx';
import { ROUTES } from '../../common/constants/routes.js';
import TimeRangeSelector from './TimeRangeSelector.jsx';

/** A page section straight on the ground: title row (title, short description, link on the right), then the content. */
export const DashboardSection = ({ title, description, action, children, className = '' }) => (
  <section className={className}>
    <header className="mb-5 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h2 className="text-xl font-semibold tracking-tight text-text-primary">{title}</h2>
        {description && <p className="mt-1 text-sm text-text-tertiary">{description}</p>}
      </div>
      {action}
    </header>
    {children}
  </section>
);

export const CardLink = ({ to, children }) => (
  <Link
    to={to}
    className="mt-1 inline-flex shrink-0 items-center gap-1 rounded-sm text-sm font-semibold text-text-link transition-colors duration-150 hover:text-text-linkHover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
  >
    {children}
    <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden />
  </Link>
);

export const CardEmpty = ({ children }) => <p className="py-6 text-sm text-text-tertiary">{children}</p>;

/** Key figures: `lead` is the one number of the page on the white panel, the rest are rows next to it. */
export const MetricOverview = ({ lead, children }) => (
  <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-2 lg:gap-12">
    {lead}
    <div className="divide-y divide-border-light">{children}</div>
  </div>
);

const ROLE_TABS = [
  { to: ROUTES.BUYER_DASHBOARD, labelKey: 'dash_tab_buyer', fallback: 'Alışlarım' },
  { to: ROUTES.SELLER_DASHBOARD, labelKey: 'dash_tab_seller', fallback: 'Satışlarım' },
];

/** Page shell: title with the buyer/seller switch, the date range, then the content. */
export const DashboardShell = ({ title, subtitle, range, children }) => {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen bg-background-page">
      <PageContainer className="pb-16 pt-8">
        <PageHeader
          title={title}
          subtitle={subtitle}
          actions={
            <LinkSwitch
              label={t('dash_role_nav', 'Panel')}
              items={ROLE_TABS.map((tab) => ({ to: tab.to, label: t(tab.labelKey, tab.fallback) }))}
            />
          }
        />
        {range && (
          <div className="mt-8">
            <TimeRangeSelector {...range} />
          </div>
        )}
        <div className="mt-8 space-y-12">{children}</div>
      </PageContainer>
    </div>
  );
};

export const DashboardSkeleton = () => (
  <div className="space-y-12" aria-busy="true">
    <MetricOverview lead={<Skeleton className="h-48 w-full rounded-xl" />}>
      {['a', 'b', 'c'].map((k) => (
        <div key={k} className="flex items-center justify-between gap-4 py-4">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-7 w-24" />
        </div>
      ))}
    </MetricOverview>
    <Skeleton className="h-72 w-full rounded-lg" />
    <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
      <Skeleton className="h-48 w-full rounded-lg" />
      <Skeleton className="h-48 w-full rounded-lg" />
    </div>
  </div>
);

export const DashboardError = ({ onRetry }) => {
  const { t } = useTranslation();
  return <ErrorState title={t('dash_load_error_title', 'Veriler yüklenemedi')} onRetry={onRetry} />;
};
