import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDateTime } from '../../common/formatters.js';
import { Copy, Check } from 'lucide-react';
import { Button, Modal } from '../../common/components/ui/index.js';

const Row = ({ label, children }) => (
  <div className="flex items-start justify-between gap-4 py-3 text-sm">
    <dt className="shrink-0 text-text-secondary">{label}</dt>
    <dd className="text-right font-semibold text-text-primary">{children}</dd>
  </div>
);

const LogDetailModal = ({ selectedLog, setSelectedLog, getEventTypeDisplay, getBrowserInfo }) => {
  const { t } = useTranslation();
  const [copiedIp, setCopiedIp] = useState(false);

  if (!selectedLog) {
    return null;
  }

  const close = () => setSelectedLog(null);
  const handleCopyIp = () => {
    if (selectedLog.ipAddress && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(selectedLog.ipAddress);
      setCopiedIp(true);
      setTimeout(() => setCopiedIp(false), 2000);
    }
  };

  const isFailure = selectedLog.eventStatus === 'FAILURE' || selectedLog.eventType?.includes('FAILURE');
  const statusDot = isFailure
    ? 'bg-status-error'
    : selectedLog.eventStatus === 'SUCCESS'
      ? 'bg-status-success'
      : 'bg-status-warning';

  return (
    <Modal
      isOpen
      onClose={close}
      title={t('event_details', 'Olay Detayları')}
      size="md"
      footer={
        <Button variant="soft" onClick={close}>
          {t('close', 'Kapat')}
        </Button>
      }
    >
      <dl className="divide-y divide-border-light">
        <Row label={t('event_type', 'Olay Türü')}>{getEventTypeDisplay(selectedLog.eventType)}</Row>
        <Row label={t('status', 'Durum')}>
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusDot}`} aria-hidden />
            {selectedLog.eventStatus}
          </span>
        </Row>
        {selectedLog.details && <Row label={t('details', 'Detaylar')}>{selectedLog.details}</Row>}
        <Row label={t('date_time', 'Tarih ve Saat')}>
          <span className="tabular-nums">{formatDateTime(selectedLog.createdAt)}</span>
        </Row>
        <Row label={t('ip_address', 'IP Adresi')}>
          <span className="inline-flex items-center gap-2">
            <span className="font-mono">{selectedLog.ipAddress || 'Bilinmiyor'}</span>
            {selectedLog.ipAddress && (
              <button
                type="button"
                onClick={handleCopyIp}
                className="rounded-full p-1.5 text-text-tertiary transition-colors duration-150 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
                aria-label="IP adresini kopyala"
              >
                {copiedIp ? (
                  <Check className="h-4 w-4" strokeWidth={1.5} />
                ) : (
                  <Copy className="h-4 w-4" strokeWidth={1.5} />
                )}
              </button>
            )}
          </span>
        </Row>
        <Row label={t('device_browser', 'Cihaz ve Tarayıcı')}>{getBrowserInfo(selectedLog.userAgent)}</Row>
      </dl>
    </Modal>
  );
};

export default LogDetailModal;
