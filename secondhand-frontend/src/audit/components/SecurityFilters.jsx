import { useTranslation } from 'react-i18next';
import Button from '../../common/components/ui/Button.jsx';
import { inputNormal } from '../../common/components/forms/inputStyles.js';

const Field = ({ label, children }) => (
  <label className="block">
    <span className="mb-1.5 block text-sm font-medium text-text-secondary">{label}</span>
    {children}
  </label>
);

const SecurityFilters = ({ filters, hasActiveFilters, updateFilter, clearFilters, auditEnums }) => {
  const { t } = useTranslation();
  const bind = (name) => ({
    value: filters[name],
    onChange: (e) => updateFilter(name, e.target.value),
    className: inputNormal,
  });

  return (
    <div className="border-b border-border-light p-5 sm:p-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label={t('event_type', 'Olay Türü')}>
          <select {...bind('eventType')}>
            <option value="">{t('all_event_types', 'Tüm Olay Türleri')}</option>
            {auditEnums?.eventTypes?.map((eventType) => (
              <option key={eventType.value} value={eventType.value}>
                {eventType.displayName}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('event_status', 'Olay Durumu')}>
          <select {...bind('eventStatus')}>
            <option value="">{t('all_statuses', 'Tüm Durumlar')}</option>
            {auditEnums?.eventStatuses?.map((eventStatus) => (
              <option key={eventStatus.value} value={eventStatus.value}>
                {eventStatus.displayName}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('ip_address', 'IP Adresi')}>
          <input type="text" placeholder={t('search_ip_address', 'IP adresi ara...')} {...bind('ipAddress')} />
        </Field>
        <Field label={t('from_date', 'Başlangıç Tarihi')}>
          <input type="date" {...bind('dateFrom')} />
        </Field>
        <Field label={t('to_date', 'Bitiş Tarihi')}>
          <input type="date" {...bind('dateTo')} />
        </Field>
        <Field label={t('device_browser', 'Cihaz ve Tarayıcı')}>
          <input
            type="text"
            placeholder={t('search_browser_device', 'örn. Chrome, Mac, Windows')}
            {...bind('userAgent')}
          />
        </Field>
      </div>
      {hasActiveFilters && (
        <Button variant="ghost" size="sm" className="mt-4" onClick={clearFilters}>
          {t('clear_all_filters', 'Tüm filtreleri temizle')}
        </Button>
      )}
    </div>
  );
};

export default SecurityFilters;
