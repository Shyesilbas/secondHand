import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { LifeBuoy } from 'lucide-react';
import PageContainer from '@/common/components/layout/PageContainer';
import { Card, EmptyState, ErrorState, PageHeader, Skeleton } from '../../common/components/ui/index.js';
import Pagination from '../../common/components/ui/Pagination.jsx';
import { formatCurrency } from '../../common/formatters.js';
import { formatDateTime } from '../../common/utils/dateFormat.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { ROUTES } from '../../common/constants/routes.js';
import { useMySupportRequests } from '../hooks/useSupportRequests.js';
import { SUPPORT_CATEGORIES, SUPPORT_SANCTION_CATEGORY } from '../supportConstants.js';
import SupportStatusDot from '../components/SupportStatusDot.jsx';

const CATEGORY = Object.fromEntries(
  [...SUPPORT_CATEGORIES, SUPPORT_SANCTION_CATEGORY].map(([value, key, fallback]) => [value, [key, fallback]]),
);

/** Help requests the user raised from orders and payment records, with the admin's answer. */
const MySupportRequestsPage = () => {
  const { t } = useTranslation();
  const [page, setPage] = useState(0);
  const query = useMySupportRequests({ page, size: 10 });
  const rows = query.data?.content ?? [];

  return (
    <div className="min-h-screen bg-background-page">
      <PageContainer className="space-y-8 py-8">
        <PageHeader
          title={t('support_my_title', 'Yardım taleplerim')}
          subtitle={t(
            'support_my_subtitle',
            'Siparişlerinizden ve ödeme kayıtlarınızdan gönderdiğiniz talepler. Yanıtlar bildirim olarak da gelir.',
          )}
        />

        {query.isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-32 w-full" />
            ))}
          </div>
        ) : query.isError ? (
          <ErrorState
            description={getErrorMessage(query.error, t('support_my_error', 'Talepler yüklenemedi.'))}
            onRetry={query.refetch}
          />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={LifeBuoy}
            title={t('support_my_empty', 'Henüz yardım talebiniz yok')}
            description={t(
              'support_my_empty_desc',
              'Bir siparişte veya ödeme kaydında sorun yaşarsanız kaydın içindeki "Yardım iste" butonunu kullanın.',
            )}
          />
        ) : (
          <div className="space-y-3">
            {rows.map((r) => {
              const [catKey, catFallback] = CATEGORY[r.category] || [r.category, r.category];
              return (
                <Card key={r.id} padding="normal" as="article">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-text-primary">
                        <span className="tabular-nums">{r.requestNo}</span>
                        <span className="font-normal text-text-tertiary"> · {t(catKey, catFallback)}</span>
                      </p>
                      <p className="text-sm text-text-tertiary">
                        {r.sanctionNo ? (
                          <Link to={ROUTES.MY_RESTRICTIONS} className="text-text-link hover:underline">
                            {t('support_my_sanction', 'Kısıtlama {{no}}', { no: r.sanctionNo })}
                          </Link>
                        ) : r.orderNumber ? (
                          <Link to={ROUTES.MY_ORDERS} className="text-text-link hover:underline">
                            {t('support_my_order', 'Sipariş {{no}}', { no: r.orderNumber })}
                          </Link>
                        ) : (
                          <Link to={ROUTES.PAYMENTS} className="text-text-link hover:underline">
                            {t('support_my_payment', 'Ödeme kaydı')}
                          </Link>
                        )}
                        {' · '}
                        <span className="tabular-nums">{formatDateTime(r.createdAt)}</span>
                      </p>
                    </div>
                    <SupportStatusDot status={r.status} />
                  </div>

                  {r.items?.length > 0 && (
                    <ul className="mt-3 space-y-0.5 text-sm text-text-secondary">
                      {r.items.map((item) => (
                        <li key={item.orderItemId} className="flex justify-between gap-3">
                          <span className="truncate">{item.listingTitle || item.listingNo}</span>
                          <span className="shrink-0 tabular-nums text-text-tertiary">
                            {formatCurrency(item.totalPrice)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <p className="mt-3 whitespace-pre-wrap text-sm text-text-primary">{r.message}</p>

                  {r.adminResponse && (
                    <div className="mt-4 border-l-2 border-accent-teal pl-4">
                      <p className="text-sm font-medium text-text-primary">
                        {t('support_my_answer', 'Destek ekibinin yanıtı')}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-text-secondary">{r.adminResponse}</p>
                      {r.resolvedAt && (
                        <p className="mt-1 text-sm tabular-nums text-text-tertiary">{formatDateTime(r.resolvedAt)}</p>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
            <Pagination page={page} totalPages={query.data?.totalPages ?? 0} onPageChange={setPage} />
          </div>
        )}
      </PageContainer>
    </div>
  );
};

export default MySupportRequestsPage;
