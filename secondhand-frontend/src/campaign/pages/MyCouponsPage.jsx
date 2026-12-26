import { useTranslation } from 'react-i18next';
import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Tag } from 'lucide-react';
import PageContainer from '@/common/components/layout/PageContainer';
import { campaignService } from '../../listing/services/campaignService.js';
import { listingService } from '../../listing/services/listingService.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import Button from '../../common/components/ui/Button.jsx';
import PageHeader from '../../common/components/ui/PageHeader.jsx';
import ErrorState from '../../common/components/ui/ErrorState.jsx';
import EmptyState from '../../common/components/ui/EmptyState.jsx';
import Skeleton from '../../common/components/ui/Skeleton.jsx';
import Pagination from '../../common/components/ui/Pagination.jsx';
import CreateCampaignModal from '../components/CreateCampaignModal.jsx';
import CampaignCard from '../components/CampaignCard.jsx';
import { refreshCampaignAffectedQueries } from '../campaignQueries.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { MINUTE_MS } from '../../common/constants/time.js';

const PAGE_SIZE = 10;

const RowSkeleton = () => (
  <div className="flex flex-col gap-x-8 gap-y-4 py-6 sm:flex-row">
    <Skeleton className="h-8 w-32 sm:w-44" />
    <div className="flex-1 space-y-2.5">
      <Skeleton className="h-6 w-56 max-w-full" />
      <Skeleton className="h-4 w-72 max-w-full" />
      <Skeleton className="h-4 w-40" />
    </div>
  </div>
);

const MyCouponsPage = () => {
  const { t } = useTranslation();
  const { showError, showSuccess, showConfirmation } = useNotification();
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState(null);
  const [page, setPage] = useState(0);

  const {
    data: campaignsPage,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: QUERY_KEYS.campaigns.my(page, PAGE_SIZE),
    queryFn: () => campaignService.listMine(page, PAGE_SIZE),
  });
  const campaigns = useMemo(() => campaignsPage?.content || [], [campaignsPage]);
  const totalPages = campaignsPage?.totalPages || 0;
  const totalElements = campaignsPage?.totalElements || 0;

  // Titles are looked up for the picked ids only; the seller's full listing list is paged and can miss them.
  const pickedIds = useMemo(
    () => [...new Set(campaigns.flatMap((c) => c.eligibleListingIds || []))].sort(),
    [campaigns],
  );
  const { data: pickedListings = [] } = useQuery({
    queryKey: QUERY_KEYS.listings.campaignPicked(pickedIds),
    queryFn: () => listingService.getListingsByIds(pickedIds),
    enabled: pickedIds.length > 0,
    staleTime: 2 * MINUTE_MS,
  });
  const listingsById = useMemo(() => new Map((pickedListings || []).map((l) => [l.id, l])), [pickedListings]);

  const deleteMutation = useMutation({
    mutationFn: (id) => campaignService.remove(id),
    onSuccess: () => {
      showSuccess(
        t('campaign_deleted_title', 'Kampanya silindi'),
        t('campaign_deleted_text', 'İndirim artık ilanlarına uygulanmıyor.'),
      );
      refreshCampaignAffectedQueries(queryClient);
    },
    onError: (e) =>
      showError(
        t('campaign_delete_failed', 'Silinemedi'),
        getErrorMessage(e, t('campaign_delete_failed_text', 'Kampanya silinemedi. Lütfen tekrar dene.')),
      ),
  });

  const confirmDelete = (campaign) => {
    showConfirmation(
      t('campaign_delete_title', 'Kampanya silinsin mi?'),
      t('campaign_delete_text', {
        defaultValue: '"{{name}}" silinecek ve indirim hemen kalkacak.',
        name: campaign.name,
      }),
      () => deleteMutation.mutate(campaign.id),
      { confirmLabel: t('campaign_delete', 'Sil'), danger: true },
    );
  };

  const openCreate = () => {
    setEditingCampaign(null);
    setIsModalOpen(true);
  };
  const openEdit = (campaign) => {
    setEditingCampaign(campaign);
    setIsModalOpen(true);
  };

  let content;
  if (isLoading) {
    content = (
      <div className="divide-y divide-border-light" aria-busy="true">
        <RowSkeleton />
        <RowSkeleton />
      </div>
    );
  } else if (isError) {
    content = <ErrorState title={t('campaign_load_error', 'Kampanyalar yüklenemedi')} onRetry={refetch} />;
  } else if (campaigns.length === 0) {
    content = (
      <EmptyState
        icon={Tag}
        title={t('campaign_empty_title', 'Henüz kampanyan yok')}
        description={t(
          'campaign_empty_text',
          'Tüm ilanlarına, bir kategoriye ya da seçtiğin ilanlara indirim tanımlayabilirsin.',
        )}
        primaryAction={{ label: t('campaign_new', 'Yeni kampanya'), onClick: openCreate }}
      />
    );
  } else {
    content = (
      <div className="divide-y divide-border-light">
        {campaigns.map((campaign) => (
          <CampaignCard
            key={campaign.id}
            campaign={campaign}
            listingsById={listingsById}
            onEdit={openEdit}
            onDelete={confirmDelete}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background-page">
      <PageContainer className="space-y-6 pb-16 pt-8">
        <PageHeader
          title={t('campaign_page_title', 'Kampanyalar')}
          subtitle={
            totalElements > 0
              ? t('campaign_page_count', { defaultValue: '{{count}} kampanya', count: totalElements })
              : t('campaign_page_subtitle', 'İlanlarına indirim tanımla.')
          }
          actions={
            campaigns.length > 0 ? (
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                {t('campaign_new', 'Yeni kampanya')}
              </Button>
            ) : null
          }
        />

        {content}

        {totalPages > 1 && (
          <div className="flex justify-center">
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={(p) => setPage(Math.max(0, Math.min(p, totalPages - 1)))}
            />
          </div>
        )}
      </PageContainer>

      <CreateCampaignModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        editingCampaign={editingCampaign}
      />
    </div>
  );
};

export default MyCouponsPage;
