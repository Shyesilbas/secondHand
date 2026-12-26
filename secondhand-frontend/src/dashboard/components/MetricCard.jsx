import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ChevronRight, TrendingDown, TrendingUp } from 'lucide-react';
import { formatPercent } from '../../common/utils/locale.js';

const Trend = ({ value }) => {
  const { t } = useTranslation();
  if (value === undefined || value === null || !Number.isFinite(value) || value === 0) return null;
  const Icon = value > 0 ? TrendingUp : TrendingDown;
  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-1.5 text-sm text-text-secondary">
      <span
        className={`inline-flex items-center gap-1.5 font-semibold tabular-nums ${value > 0 ? 'text-status-success-text' : 'text-status-error-text'}`}
      >
        <Icon className="h-4 w-4" strokeWidth={1.5} aria-hidden />
        {formatPercent(Math.abs(value), 1)}
      </span>
      {t('dash_vs_previous', 'önceki döneme göre')}
    </p>
  );
};

/** The one number the page is about, on the white panel, with the change against the previous period. */
export const LeadMetric = ({ title, value, trend }) => (
  <section className="rounded-lg border border-border-light bg-background-primary p-6 sm:p-8">
    <h2 className="text-base font-semibold text-text-secondary">{title}</h2>
    <p className="mt-1 break-words text-3xl font-bold tabular-nums tracking-tight text-text-primary">{value}</p>
    <Trend value={trend} />
  </section>
);

/** One figure as a row: label and note left, value right. With `to` the row opens the page where it can be acted on. */
const MetricRow = ({ title, value, subtitle, to, emphasis = false }) => {
  const body = (
    <>
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-semibold text-text-primary group-hover:underline">{title}</h3>
        {subtitle && <p className="mt-0.5 text-sm text-text-tertiary">{subtitle}</p>}
      </div>
      <p
        className={`shrink-0 text-xl font-bold tabular-nums tracking-tight ${emphasis ? 'text-status-warning-text' : 'text-text-primary'}`}
      >
        {value}
      </p>
      {to && <ChevronRight className="-ml-2 h-4 w-4 shrink-0 text-text-tertiary" strokeWidth={1.5} aria-hidden />}
    </>
  );
  const layout = 'flex items-center gap-4 py-4';

  return to ? (
    <Link
      to={to}
      className={`group ${layout} rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus`}
    >
      {body}
    </Link>
  ) : (
    <div className={layout}>{body}</div>
  );
};

export default MetricRow;
