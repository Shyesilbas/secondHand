import { useTranslation } from 'react-i18next';

const ViewStatisticsCard = ({ viewStats, periodDays = 7 }) => {
  const { t } = useTranslation();
  if (!viewStats) return null;
  const totalViews = viewStats.totalViews || 0;
  const uniqueViews = viewStats.uniqueViews || 0;
  const repeatViews = Math.max(0, totalViews - uniqueViews);
  const average = uniqueViews > 0 ? Math.round((totalViews / uniqueViews) * 10) / 10 : 0;
  const stats = [
    [t('view_total', 'Toplam görüntülenme'), totalViews],
    [t('view_unique', 'Tekil ziyaretçi'), uniqueViews],
    [t('view_average', 'Kişi başı görüntülenme'), average],
  ];

  return (
    <section>
      <h3 className="text-sm text-text-secondary">
        {t('view_stats_period', 'Son {{count}} gün', { count: periodDays })}
      </h3>
      <dl className="mt-4 grid grid-cols-3 gap-4">
        {stats.map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="mt-1 text-sm text-text-tertiary">{label}</dt>
            <dd className="text-2xl font-semibold tabular-nums text-text-primary">{value}</dd>
          </div>
        ))}
      </dl>
      {repeatViews > 0 && (
        <p className="mt-5 text-sm text-text-secondary">
          {t('view_repeat_count', '{{count}} görüntülenme, ilana yeniden bakan ziyaretçilerden geldi.', {
            count: repeatViews,
          })}
        </p>
      )}
    </section>
  );
};
export default ViewStatisticsCard;
