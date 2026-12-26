import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import PageContainer from '@/common/components/layout/PageContainer';
import { Button, Card, EmptyState, ErrorState, PageHeader, Skeleton } from '../../common/components/ui/index.js';
import { formatDateTime } from '../../common/utils/dateFormat.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { ROUTES } from '../../common/constants/routes.js';
import { useMySanctions } from '../hooks/useComplaints.js';
import SupportRequestModal from '../../support/components/SupportRequestModal.jsx';

const ACTION_LABELS = {
  SEND_MESSAGE: ['restriction_action_message', 'Mesaj gönderme'],
  CREATE_LISTING: ['restriction_action_listing', 'İlan verme'],
  MAKE_OFFER: ['restriction_action_offer', 'Teklif verme'],
  CHECKOUT: ['restriction_action_checkout', 'Satın alma'],
};

const REASON_LABELS = {
  HARASSMENT: ['restriction_reason_harassment', 'Taciz veya hakaret'],
  FRAUD_RISK: ['restriction_reason_fraud', 'Dolandırıcılık şüphesi'],
  OFF_PLATFORM_TRADING: ['restriction_reason_off_platform', 'Platform dışı işlem'],
  PROHIBITED_LISTING: ['restriction_reason_listing', 'Kurallara aykırı ilan'],
  PAYMENT_ABUSE: ['restriction_reason_payment', 'Ödeme kötüye kullanımı'],
  SPAM: ['restriction_reason_spam', 'Spam veya toplu mesaj'],
  COMPLAINT_DECISION: ['restriction_reason_complaint', 'Şikayet kararı'],
  POLICY_VIOLATION: ['restriction_reason_policy', 'Kullanım koşulları ihlali'],
  OTHER: ['restriction_reason_other', 'Diğer'],
};

const STATUS = {
  ACTIVE: ['restriction_status_active', 'Yürürlükte', 'bg-status-error'],
  EXPIRED: ['restriction_status_expired', 'Süresi doldu', 'bg-text-tertiary'],
  LIFTED: ['restriction_status_lifted', 'Kaldırıldı', 'bg-status-success'],
};

const label = (t, map, key) => (map[key] ? t(map[key][0], map[key][1]) : key);

/**
 * The user's restrictions with the message the team wrote. A running team restriction can be appealed
 * through a help request; a complaint decision is appealed on the complaint itself.
 */
const MyRestrictionsPage = () => {
  const { t } = useTranslation();
  const query = useMySanctions();
  const [appeal, setAppeal] = useState(null);
  const rows = query.data ?? [];

  return (
    <div className="min-h-screen bg-background-page">
      <PageContainer className="space-y-8 py-8">
        <PageHeader
          title={t('restrictions_title', 'Kısıtlamalarım')}
          subtitle={t('restrictions_subtitle', 'Hesabınıza uygulanan kısıtlamalar, gerekçeleri ve süreleri.')}
        />

        {query.isLoading ? (
          <div className="space-y-3">
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-32 w-full" />
            ))}
          </div>
        ) : query.isError ? (
          <ErrorState
            description={getErrorMessage(query.error, t('restrictions_error', 'Kısıtlamalar yüklenemedi.'))}
            onRetry={query.refetch}
          />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title={t('restrictions_empty', 'Hesabınızda kısıtlama yok')}
            description={t(
              'restrictions_empty_desc',
              'Topluluk kurallarına uyduğunuz sürece tüm işlemleri kullanabilirsiniz.',
            )}
          />
        ) : (
          <div className="space-y-3">
            {rows.map((s) => {
              const running = s.status === 'ACTIVE' && (!s.endsAt || new Date(s.endsAt) > new Date());
              const status = STATUS[running ? 'ACTIVE' : s.status === 'ACTIVE' ? 'EXPIRED' : s.status];
              return (
                <Card key={s.id} padding="normal" as="article">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-text-primary">
                        {s.accountBlock
                          ? t('restrictions_account', 'Hesap kapatıldı')
                          : (s.actions || []).map((a) => label(t, ACTION_LABELS, a)).join(', ')}
                      </p>
                      <p className="text-sm tabular-nums text-text-tertiary">
                        {s.sanctionNo} · {label(t, REASON_LABELS, s.reasonCategory)} · {formatDateTime(s.startsAt)}
                        {' - '}
                        {s.endsAt ? formatDateTime(s.endsAt) : t('restrictions_permanent', 'Süresiz')}
                      </p>
                    </div>
                    {status && (
                      <span className="inline-flex items-center gap-1.5 text-sm text-text-tertiary">
                        <span className={`h-1.5 w-1.5 rounded-full ${status[2]}`} aria-hidden />
                        {t(status[0], status[1])}
                      </span>
                    )}
                  </div>
                  <p className="mt-3 whitespace-pre-line text-sm text-text-secondary">{s.userMessage}</p>
                  {running && (
                    <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border-light pt-3">
                      {s.appealViaSupport ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            setAppeal({ type: 'SANCTION', sanctionId: s.id, label: s.sanctionNo, items: [] })
                          }
                        >
                          {t('restrictions_appeal', 'İtiraz et')}
                        </Button>
                      ) : (
                        <Link to={ROUTES.COMPLAINTS} className="text-sm text-text-link hover:underline">
                          {t('restrictions_appeal_complaint', 'Şikayet kararına Şikayetlerim sayfasından itiraz edin')}
                        </Link>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </PageContainer>

      <SupportRequestModal isOpen={Boolean(appeal)} subject={appeal} onClose={() => setAppeal(null)} />
    </div>
  );
};

export default MyRestrictionsPage;
