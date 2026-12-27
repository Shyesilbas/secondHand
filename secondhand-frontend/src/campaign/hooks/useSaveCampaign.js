import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { campaignService } from '../../listing/services/campaignService.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { refreshCampaignAffectedQueries } from '../campaignQueries.js';

/** `mutate({ id, payload })`: updates the campaign, or creates one without an `id`. */
export const useSaveCampaign = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { showError, showSuccess } = useNotification();
  return useMutation({
    mutationFn: ({ id, payload }) => (id ? campaignService.update(id, payload) : campaignService.create(payload)),
    onSuccess: (_data, { id }) => {
      // Listing prices change with the campaign wherever the dialog was opened from.
      refreshCampaignAffectedQueries(queryClient);
      if (id) {
        showSuccess(
          t('campaign_updated_title', 'Kampanya güncellendi'),
          t('campaign_updated_body', 'Kampanyan güncellendi.'),
        );
      } else {
        showSuccess(
          t('campaign_created_title', 'Kampanya oluşturuldu'),
          t('campaign_created_body', 'Kampanyan oluşturuldu.'),
        );
      }
    },
    onError: (error) => showError(null, getErrorMessage(error, t('campaign_save_failed', 'Kampanya kaydedilemedi.'))),
  });
};
