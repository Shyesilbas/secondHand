import { useTranslation } from 'react-i18next';
import { useMemo } from 'react';
import { Line } from 'react-chartjs-2';
import { formatCurrency, formatCurrencyCompact } from '../../common/formatters.js';
import { Clock } from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import {
  computeHistoryStats,
  computePercentageChange,
  formatHistoryDateLabel,
  getHistoryCurrency,
  sortPriceHistoryAsc,
  sortPriceHistoryDesc,
} from '../utils/priceHistoryUtils.js';
import { EmptyState, ErrorState, Skeleton } from '../../common/components/ui/index.js';
import { resolveChartColors } from '../../common/theme/themeTokens.js';
import { useColorScheme } from '../../common/hooks/useColorScheme.js';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler);

const StatItem = ({ title, value, subtext }) => (
  <div className="min-w-0">
    <dt className="text-sm text-text-tertiary">{title}</dt>
    <dd className="mt-1 text-base font-semibold tabular-nums text-text-primary">
      {value}
      {subtext && <span className="mt-0.5 block text-sm font-normal text-text-tertiary">{subtext}</span>}
    </dd>
  </div>
);

const PriceHistoryTab = ({ priceHistory, loading, error, currency }) => {
  const { t } = useTranslation();
  const { colorScheme } = useColorScheme();
  const stats = useMemo(() => computeHistoryStats(priceHistory || [], currency), [priceHistory, currency]);
  const currencyCode = stats?.currency || currency || 'TRY';
  const historyAsc = useMemo(() => sortPriceHistoryAsc(priceHistory || []), [priceHistory]);
  const chartColors = useMemo(() => {
    void colorScheme;
    return resolveChartColors();
  }, [colorScheme]);

  const chartData = useMemo(() => {
    const labels = [];
    const prices = [];
    const pointsMeta = [];

    const oldest = historyAsc[0];
    if (oldest?.oldPrice != null && Number.isFinite(Number(oldest.oldPrice))) {
      const initialCurrency = getHistoryCurrency(oldest, currencyCode) || currencyCode;
      labels.push(t('initial', 'Başlangıç'));
      prices.push(Number(oldest.oldPrice));
      pointsMeta.push({
        price: Number(oldest.oldPrice),
        currency: initialCurrency,
        label: t('initial_price', 'Başlangıç Fiyatı'),
      });
    }

    historyAsc.forEach((item) => {
      const entryCurrency = getHistoryCurrency(item, currencyCode) || currencyCode;
      labels.push(formatHistoryDateLabel(item?.changeDate));
      prices.push(Number(item?.newPrice));
      pointsMeta.push({
        price: Number(item?.newPrice),
        currency: entryCurrency,
        label: formatHistoryDateLabel(item?.changeDate),
        item,
      });
    });

    return {
      labels,
      pointsMeta,
      datasets: [
        {
          label: t('price', 'Fiyat'),
          data: prices,
          borderColor: chartColors.line,
          backgroundColor: (context) => {
            const ctx = context.chart.ctx;
            const gradient = ctx.createLinearGradient(0, 0, 0, 220);
            gradient.addColorStop(0, chartColors.areaTop);
            gradient.addColorStop(1, chartColors.areaBottom);
            return gradient;
          },
          borderWidth: 2,
          pointRadius: 3,
          pointHoverRadius: 5,
          pointBackgroundColor: chartColors.pointFill,
          pointBorderColor: chartColors.line,
          pointBorderWidth: 2,
          fill: true,
          tension: 0.25,
        },
      ],
    };
  }, [
    historyAsc,
    currencyCode,
    t,
    chartColors.line,
    chartColors.areaTop,
    chartColors.areaBottom,
    chartColors.pointFill,
  ]);

  const chartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: {
        duration: 650,
        easing: 'easeOutCubic',
      },
      plugins: {
        legend: {
          display: false,
        },
        tooltip: {
          backgroundColor: chartColors.tooltipBg,
          titleColor: chartColors.tooltipText,
          bodyColor: chartColors.tooltipText,
          padding: 10,
          cornerRadius: 6,
          displayColors: false,
          callbacks: {
            label: function (context) {
              const meta = chartData.pointsMeta?.[context.dataIndex];
              const entryCurrency = meta?.currency || currencyCode;
              return formatCurrency(context.parsed.y, entryCurrency);
            },
          },
        },
      },
      scales: {
        x: {
          grid: {
            display: false,
          },
          ticks: {
            color: chartColors.tick,
            font: {
              size: 10,
            },
          },
        },
        y: {
          grid: {
            color: chartColors.grid,
            borderDash: [6, 6],
          },
          ticks: {
            color: chartColors.tick,
            font: {
              size: 10,
            },
            maxTicksLimit: 6,
            callback: function (value, index, ticks) {
              if (!ticks || !ticks.length) {
                return formatCurrencyCompact(value, currencyCode);
              }
              const step = ticks.length > 1 ? Math.abs(ticks[1].value - ticks[0].value) : 0;
              let decimals = 1;
              if (value >= 1000000) {
                if (step > 0 && step < 100000) decimals = 2;
              } else if (value >= 1000) {
                if (step > 0 && step < 100) decimals = 2;
              }

              const current = formatCurrencyCompact(value, currencyCode, { maximumFractionDigits: decimals });
              if (index > 0 && ticks[index - 1]) {
                const prev = formatCurrencyCompact(ticks[index - 1].value, currencyCode, {
                  maximumFractionDigits: decimals,
                });
                if (current === prev) return '';
              }
              return current;
            },
          },
        },
      },
      interaction: {
        intersect: false,
        mode: 'index',
      },
    }),
    [currencyCode, chartData, chartColors.tooltipBg, chartColors.tooltipText, chartColors.tick, chartColors.grid],
  );

  const historyDesc = useMemo(() => sortPriceHistoryDesc(priceHistory || []), [priceHistory]);

  const statItems = useMemo(() => {
    const pct = Number(stats?.pct);
    const diff = Number(stats?.diff);
    const hasPct = Number.isFinite(pct);
    const hasDiff = Number.isFinite(diff);
    const changeValue = hasPct ? `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%` : '—';
    const changeSubtext = hasDiff
      ? `${diff > 0 ? '+' : diff < 0 ? '-' : ''}${formatCurrency(Math.abs(diff), currencyCode)}`
      : null;

    const hasRange = stats?.min != null && stats?.max != null;
    const rangeValue = !hasRange
      ? '—'
      : stats.min === stats.max
        ? formatCurrency(stats.min, currencyCode)
        : `${formatCurrency(stats.min, currencyCode)} – ${formatCurrency(stats.max, currencyCode)}`;

    const rangeSubtext =
      stats?.changesCount != null
        ? stats.changesCount === 1
          ? t('one_change', '1 değişiklik')
          : t('multiple_changes', '{{count}} değişiklik', { count: stats.changesCount })
        : null;

    return [
      {
        title: t('current_price', 'Güncel Fiyat'),
        value: formatCurrency(stats?.current, currencyCode),
        subtext: null,
      },
      {
        title: t('initial_price', 'Başlangıç Fiyatı'),
        value: formatCurrency(stats?.initial, currencyCode),
        subtext: t('starting_point', 'Başlangıç noktası'),
      },
      {
        title: t('total_change', 'Toplam Değişim'),
        value: changeValue,
        subtext: changeSubtext,
      },
      {
        title: t('range', 'Aralık'),
        value: rangeValue,
        subtext: rangeSubtext,
      },
    ];
  }, [currencyCode, stats, t]);

  if (error) {
    return <ErrorState title={t('unable_to_load_price_history')} description={t('please_try_again_later')} />;
  }

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label={t('analyzing_price_trends')}>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  if (!priceHistory || priceHistory.length === 0) {
    return (
      <EmptyState
        icon={Clock}
        title={t('no_price_history_yet')}
        description={t('this_listing_hasn_t_had_any_price_change')}
      />
    );
  }

  return (
    <div className="space-y-8">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
        {statItems.map((s) => (
          <StatItem key={s.title} {...s} />
        ))}
      </dl>

      <div className="h-56">
        <Line key={colorScheme} data={chartData} options={chartOptions} />
      </div>

      <section>
        <h3 className="mb-1 text-sm font-semibold text-text-primary">{t('price_history')}</h3>
        <ul className="divide-y divide-border-light">
          {historyDesc.map((entry, idx) => {
            const pct = entry?.percentageChange ?? computePercentageChange(entry?.oldPrice, entry?.newPrice);
            const pctValue = Number(pct);
            const hasPct = pct != null && Number.isFinite(pctValue);
            const tone =
              !hasPct || pctValue === 0
                ? 'text-text-tertiary'
                : pctValue > 0
                  ? 'text-status-error-text'
                  : 'text-status-success-text';
            const entryCurrency = getHistoryCurrency(entry, currencyCode) || currencyCode;
            return (
              <li key={entry.id ?? idx} className="flex items-baseline justify-between gap-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="text-text-primary">{formatHistoryDateLabel(entry?.changeDate)}</p>
                  {entry?.oldPrice != null && (
                    <p className="mt-0.5 tabular-nums text-text-tertiary">
                      {t('previous')}: {formatCurrency(entry.oldPrice, entryCurrency)}
                    </p>
                  )}
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <p className="font-semibold text-text-primary">{formatCurrency(entry?.newPrice, entryCurrency)}</p>
                  <p className={`mt-0.5 ${tone}`}>
                    {hasPct ? `${pctValue > 0 ? '+' : ''}${pctValue.toFixed(1)}%` : '—'}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
};

export default PriceHistoryTab;
