import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  createComplaint,
  getMyComplaints,
  getMyRestriction,
  getMySanctions,
  getReceivedComplaints,
  submitAppeal,
} from '../services/complaintService.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { COMPLAINT_DEFAULTS } from '../complaintConstants.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';

const LIST_OPTIONS = {
  staleTime: COMPLAINT_DEFAULTS.STALE_TIME_MS,
  gcTime: COMPLAINT_DEFAULTS.GC_TIME_MS,
};

export const useMyComplaints = ({ enabled = true } = {}) =>
  useQuery({ queryKey: QUERY_KEYS.complaints.my, queryFn: getMyComplaints, enabled, ...LIST_OPTIONS });

export const useReceivedComplaints = ({ enabled = true } = {}) =>
  useQuery({ queryKey: QUERY_KEYS.complaints.received, queryFn: getReceivedComplaints, enabled, ...LIST_OPTIONS });

export const useMyRestriction = ({ enabled = true } = {}) =>
  useQuery({
    queryKey: QUERY_KEYS.complaints.restriction,
    queryFn: getMyRestriction,
    enabled,
    staleTime: COMPLAINT_DEFAULTS.RESTRICTION_STALE_TIME_MS,
  });

export const useMySanctions = ({ enabled = true } = {}) =>
  useQuery({
    queryKey: QUERY_KEYS.complaints.sanctions,
    queryFn: getMySanctions,
    enabled,
    staleTime: COMPLAINT_DEFAULTS.RESTRICTION_STALE_TIME_MS,
  });

/** What the signed-in user may do right now; everything is allowed until the restriction loads. */
export const useRestrictionFlags = () => {
  const { data } = useMyRestriction();
  return {
    canSendMessages: data?.canSendMessages !== false,
    canCreateListings: data?.canCreateListings !== false,
    canMakeOffers: data?.canMakeOffers !== false,
    canCheckout: data?.canCheckout !== false,
  };
};

export const useCreateComplaint = () => {
  const { t } = useTranslation();
  const { showNotification } = useNotification();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createComplaint,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.complaints.my });
      showNotification({
        type: 'success',
        title: t('complaint_submitted_title', 'Şikayet gönderildi'),
        message: t(
          'complaint_submitted_success',
          'Şikayetiniz başarıyla gönderildi. Şikayetlerinizi Profil -> Hızlı İşlemler -> Destek & Şikayetler bölümünden takip edebilirsiniz.',
        ),
      });
    },
    onError: (err) => {
      showNotification({
        type: 'error',
        title: t('complaint_submit_failed_title', 'Şikayet gönderilemedi'),
        message: getErrorMessage(err, t('complaint_submit_failed_fallback', 'Şikayet gönderilirken bir hata oluştu.')),
      });
    },
  });
};

export const useSubmitAppeal = () => {
  const { t } = useTranslation();
  const { showNotification } = useNotification();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: submitAppeal,
    onSuccess: (updated) => {
      queryClient.setQueryData(QUERY_KEYS.complaints.received, (list) =>
        Array.isArray(list) ? list.map((c) => (c.complaintId === updated.complaintId ? updated : c)) : list,
      );
      showNotification({
        type: 'success',
        title: t('complaint_appeal_submitted_title', 'İtiraz gönderildi'),
        message: t(
          'complaint_appeal_submitted_success',
          'Aura kararı tekrar inceleyecek. Sonuç hakkında size bildirim gönderilecektir.',
        ),
      });
    },
    onError: (err) => {
      showNotification({
        type: 'error',
        title: t('complaint_appeal_failed_title', 'İtiraz gönderilemedi'),
        message: getErrorMessage(err, t('complaint_appeal_failed_fallback', 'İtiraz gönderilirken bir hata oluştu.')),
      });
    },
  });
};
