import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { Sparkles, Image as ImageIcon } from 'lucide-react';
import { formatCurrency, formatDate } from '../../common/formatters.js';
import { useMyShowcases } from '../hooks/useMyShowcases.js';
import ShowcaseModal from './ShowcaseModal.jsx';
import { Alert, Button, Card, Modal, SkeletonList, EmptyState, Tabs } from '../../common/components/ui/index.js';
import { useState, useMemo } from 'react';

const calculateRemainingDays = (endDate) => {
  const end = new Date(endDate);
  const now = new Date();
  const diff = end - now;
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
};

const MyShowcasesPanel = ({ userId }) => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('all');
  const [localError, setLocalError] = useState(null);
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [activeExtendShowcase, setActiveExtendShowcase] = useState(null);

  const { showcases, isLoading, error, cancelShowcase, isMutating, cancelError, refresh } = useMyShowcases(userId);

  const actionError = localError || cancelError || error;

  // The number of days is chosen in the dialog, next to its price.
  const handleExtend = (showcase) =>
    setActiveExtendShowcase({
      id: showcase.id,
      listingId: showcase.listing?.id,
      listingTitle: showcase.listing?.title || '',
    });

  const handleCancel = async () => {
    if (!confirmCancelId) return;
    try {
      setLocalError(null);
      await cancelShowcase(confirmCancelId);
      setConfirmCancelId(null);
    } catch (err) {
      setLocalError(getErrorMessage(err, t('showcase_cancel_failed', 'Vitrin iptal edilemedi.')));
      setConfirmCancelId(null);
    }
  };

  const processedShowcases = useMemo(() => {
    const now = new Date();
    const items = showcases.map((item) => {
      const remaining = calculateRemainingDays(item.endDate);
      const isExpired = new Date(item.endDate) < now || remaining === 0;
      return { ...item, remaining, isExpired };
    });

    return items.sort((a, b) => {
      if (a.isExpired && !b.isExpired) return 1;
      if (!a.isExpired && b.isExpired) return -1;
      if (!a.isExpired && !b.isExpired) return a.remaining - b.remaining;
      return new Date(b.endDate) - new Date(a.endDate);
    });
  }, [showcases]);

  const filteredShowcases = useMemo(() => {
    if (activeTab === 'active') return processedShowcases.filter((s) => !s.isExpired);
    if (activeTab === 'expired') return processedShowcases.filter((s) => s.isExpired);
    return processedShowcases;
  }, [processedShowcases, activeTab]);

  const counts = useMemo(() => {
    const active = processedShowcases.filter((s) => !s.isExpired).length;
    const expired = processedShowcases.filter((s) => s.isExpired).length;
    return { all: processedShowcases.length, active, expired };
  }, [processedShowcases]);

  const tabs = [
    { id: 'all', label: t('all', 'Tümü'), count: counts.all },
    { id: 'active', label: t('active', 'Aktif'), count: counts.active },
    { id: 'expired', label: t('expired', 'Süresi Doldu'), count: counts.expired },
  ];

  return (
    <Card as="section" border="light" shadow={false}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between ">
        <div>
          <h2 className="text-lg font-semibold text-text-primary">{t('my_showcases', 'Vitrinlerim')}</h2>
          <p className="mt-0.5 text-sm text-text-tertiary">
            {t(
              'manage_and_track_your_active_listing_pro',
              'Aktif ilan promosyonlarınızı ve görsel öne çıkarmalarınızı yönetin ve takip edin.',
            )}
          </p>
        </div>
        <Tabs ariaLabel={t('my_showcases', 'Vitrinlerim')} items={tabs} activeKey={activeTab} onChange={setActiveTab} />
      </div>
      {actionError && (
        <div className="mt-4">
          <Alert message={actionError} />
        </div>
      )}
      <div className="mt-5">
        {isLoading ? (
          <SkeletonList />
        ) : filteredShowcases.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title={t('no_showcases_found', 'Vitrin Bulunamadı')}
            description={
              activeTab === 'expired'
                ? t('no_expired_showcases', 'Süresi dolmuş vitrin ilanınız bulunmuyor.')
                : activeTab === 'active'
                  ? t(
                      'no_active_showcases',
                      'Şu anda yayında olan vitrin ilanınız yok. İlanlarınızı vitrine taşıyarak daha hızlı satış yapabilirsiniz.',
                    )
                  : t(
                      'no_showcases_desc',
                      'İlanlarınızı vitrine taşıyarak ana sayfa ve arama sonuçlarında en üst sıralarda gösterin.',
                    )
            }
          />
        ) : (
          <ul className="divide-y divide-border-light">
            {filteredShowcases.map((showcase) => {
              const thumbUrl = showcase.listing?.imageUrl;
              const title = showcase.listing?.title || t('promoted_listing', 'İlan');
              const endsSoon = !showcase.isExpired && showcase.remaining <= 3;
              const dot = showcase.isExpired ? 'bg-text-muted' : endsSoon ? 'bg-status-warning' : 'bg-status-success';
              const statusText = showcase.isExpired
                ? t('expired', 'Süresi Doldu')
                : `${showcase.remaining} ${t('days_left', 'gün kaldı')}`;

              return (
                <li key={showcase.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4 first:pt-0 last:pb-0">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded bg-secondary-200 text-text-muted">
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt=""
                        className={`h-full w-full object-cover ${showcase.isExpired ? 'opacity-60 grayscale' : ''}`}
                      />
                    ) : (
                      <ImageIcon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 basis-48">
                    <h3 className="truncate text-sm font-medium text-text-primary" title={title}>
                      {title}
                    </h3>
                    <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm tabular-nums text-text-tertiary">
                      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden />
                      <span className={endsSoon ? 'text-status-warning-text' : ''}>{statusText}</span>
                      <span aria-hidden>·</span>
                      <span>{formatDate(showcase.endDate)}</span>
                      <span aria-hidden>·</span>
                      <span>{formatCurrency(showcase.totalCost, 'TRY')}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {!showcase.isExpired && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmCancelId(showcase.id)}
                        disabled={isMutating}
                      >
                        {t('cancel_showcase', 'Vitrini İptal Et')}
                      </Button>
                    )}
                    <Button variant="secondary" size="sm" onClick={() => handleExtend(showcase)} disabled={isMutating}>
                      {showcase.isExpired ? t('re_boost', 'Yeniden Öne Çıkar') : t('extend', 'Süreyi Uzat')}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Cancel Confirmation Modal */}
      <Modal
        isOpen={Boolean(confirmCancelId)}
        onClose={() => setConfirmCancelId(null)}
        title={t('cancel_boosting', 'Öne Çıkarmayı İptal Et?')}
        size="sm"
        footer={
          <>
            <Button variant="soft" onClick={() => setConfirmCancelId(null)}>
              {t('give_up', 'Vazgeç')}
            </Button>
            <Button variant="destructive" onClick={handleCancel}>
              {t('yes_cancel', 'Evet, iptal et')}
            </Button>
          </>
        }
      >
        <p className="text-base text-text-secondary">
          {t(
            'are_you_sure_you_want_to_stop_boosting_t',
            'Bu ilanı öne çıkarmayı durdurmak istediğinize emin misiniz? Bu, ilanı derhal tüm premium vitrin alanlarından kaldıracaktır.',
          )}
        </p>
      </Modal>

      {/* Extend Showcase Modal */}
      {activeExtendShowcase && (
        <ShowcaseModal
          isOpen={Boolean(activeExtendShowcase)}
          onClose={() => setActiveExtendShowcase(null)}
          listingId={activeExtendShowcase.listingId}
          listingTitle={activeExtendShowcase.listingTitle}
          isExtension={true}
          showcaseId={activeExtendShowcase.id}
          onSuccess={() => {
            setActiveExtendShowcase(null);
            refresh();
          }}
        />
      )}
    </Card>
  );
};

export default MyShowcasesPanel;
