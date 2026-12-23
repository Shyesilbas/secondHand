import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { userService } from '../services/userService.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { SECOND_MS } from '../../common/constants/time.js';

export const useBlockStatus = (userId, { enabled = true } = {}) =>
  useQuery({
    queryKey: QUERY_KEYS.users.blockStatus(userId),
    queryFn: () => userService.getBlockStatus(userId),
    enabled: Boolean(userId) && enabled,
    staleTime: 30 * SECOND_MS,
  });

export const useBlockedUsers = ({ enabled = true } = {}) =>
  useQuery({
    queryKey: QUERY_KEYS.users.blocked,
    queryFn: userService.getBlockedUsers,
    enabled,
  });

// A block changes what the viewer may see everywhere, so listings, chat and the profile all refetch.
const invalidateAfterBlockChange = (queryClient) => {
  queryClient.invalidateQueries({ queryKey: QUERY_KEYS.users.all });
  queryClient.invalidateQueries({ queryKey: QUERY_KEYS.listings.all });
  queryClient.invalidateQueries({ queryKey: QUERY_KEYS.showcases.all });
  queryClient.invalidateQueries({ queryKey: QUERY_KEYS.chat.all });
};

const useBlockMutation = (mutationFn, successMessage) => {
  const queryClient = useQueryClient();
  const { showSuccess, showError } = useNotification();
  return useMutation({
    mutationFn,
    onSuccess: (status, userId) => {
      queryClient.setQueryData(QUERY_KEYS.users.blockStatus(userId), status);
      invalidateAfterBlockChange(queryClient);
      showSuccess('', successMessage);
    },
    onError: (err) => showError(null, getErrorMessage(err, 'İşlem tamamlanamadı.')),
  });
};

export const useBlockUser = () => useBlockMutation(userService.blockUser, 'Kullanıcı engellendi.');
export const useUnblockUser = () => useBlockMutation(userService.unblockUser, 'Engel kaldırıldı.');

export const useUserSettings = ({ enabled = true } = {}) =>
  useQuery({ queryKey: QUERY_KEYS.users.settings, queryFn: userService.getSettings, enabled });

export const useUpdateUserSettings = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { showError } = useNotification();
  return useMutation({
    mutationFn: userService.updateSettings,
    onSuccess: (settings) => {
      queryClient.setQueryData(QUERY_KEYS.users.settings, settings);
    },
    onError: (err) => showError(null, getErrorMessage(err, t('setting_save_failed', 'Ayar kaydedilemedi.'))),
  });
};
