import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ewalletService } from '../services/ewalletService.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { MINUTE_MS } from '../../common/constants/time.js';

export const useEWallet = (options = {}) => {
  const { t } = useTranslation();
  const { showSuccess, showError } = useNotification();
  const { user } = useAuthState();
  const queryClient = useQueryClient();
  const enabled = options.enabled ?? true;

  // ---- Query: Fetch wallet ----
  const {
    data: eWallet = null,
    isLoading: walletLoading,
    error: walletError,
    refetch: refreshWallet,
  } = useQuery({
    queryKey: QUERY_KEYS.ewallet.byUser(user?.id),
    queryFn: ewalletService.getEWallet,
    enabled: Boolean(user?.id) && enabled,
    staleTime: 5 * MINUTE_MS,
    gcTime: 15 * MINUTE_MS,
    retry: (failureCount, error) => {
      if (error?.response?.status === 404) return false;
      return failureCount < 2;
    },
  });

  const invalidateWallet = () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ewallet.all });

  // ---- Helper: wrap mutation ----
  const useMutationWithNotification = (mutationFn, successMsg, errorMsg) =>
    useMutation({
      mutationFn,
      onSuccess: () => {
        invalidateWallet();
        if (successMsg) showSuccess(null, successMsg);
      },
      onError: (err) => {
        const msg = getErrorMessage(err, errorMsg);
        showError(null, msg);
      },
    });

  const createMutation = useMutationWithNotification(
    (opts = {}) =>
      ewalletService.createEWallet({
        limit: opts.limit ?? 1000,
        spendingWarningLimit: opts.spendingWarningLimit ?? 200,
      }),
    t('ewallet_created', 'Cüzdanınız oluşturuldu.'),
    t('ewallet_create_failed', 'Cüzdan oluşturulamadı.'),
  );

  const updateLimitsMutation = useMutationWithNotification(
    (newLimit) => ewalletService.updateLimits(newLimit),
    t('ewallet_limit_updated', 'Limit güncellendi.'),
    t('ewallet_limit_failed', 'Limit güncellenemedi.'),
  );

  const updateSpendingWarningMutation = useMutationWithNotification(
    (newLimit) => ewalletService.updateSpendingWarningLimit(newLimit),
    t('ewallet_warning_updated', 'Harcama uyarı limiti güncellendi.'),
    t('ewallet_warning_failed', 'Harcama uyarı limiti güncellenemedi.'),
  );

  const removeSpendingWarningMutation = useMutationWithNotification(
    () => ewalletService.removeSpendingWarningLimit(),
    t('ewallet_warning_removed', 'Harcama uyarı limiti kaldırıldı.'),
    t('ewallet_warning_remove_failed', 'Harcama uyarı limiti kaldırılamadı.'),
  );

  const depositMutation = useMutationWithNotification(
    ({ amount, idempotencyKey }) => ewalletService.deposit(amount, idempotencyKey),
    t('ewallet_deposited', 'Para cüzdanınıza eklendi.'),
    t('ewallet_deposit_failed', 'Para yüklenemedi.'),
  );

  const withdrawMutation = useMutationWithNotification(
    ({ amount, idempotencyKey }) => ewalletService.withdraw(amount, idempotencyKey),
    t('ewallet_withdrawn', 'Para çekme işlemi tamamlandı.'),
    t('ewallet_withdraw_failed', 'Para çekilemedi.'),
  );

  // ---- Transactions (on-demand) ----
  const fetchTransactions = async (page = 0, size = 10) => {
    const data = await ewalletService.getTransactions(page, size);
    return data.content || data;
  };

  // ---- Balance check (non-mutating) ----
  const checkBalance = async (amount) => {
    try {
      return await ewalletService.checkBalance(amount);
    } catch {
      return false;
    }
  };

  const isPending =
    createMutation.isPending ||
    updateLimitsMutation.isPending ||
    updateSpendingWarningMutation.isPending ||
    removeSpendingWarningMutation.isPending ||
    depositMutation.isPending ||
    withdrawMutation.isPending;

  return {
    eWallet,
    isLoading: walletLoading,
    loading: walletLoading || isPending,
    error: walletError ? getErrorMessage(walletError, t('ewallet_load_failed', 'Cüzdan bilgisi yüklenemedi.')) : null,
    // 404 means the user has not opened a wallet yet, which is not a failure.
    hasNoWallet: walletError?.response?.status === 404,
    createEWallet: (opts) => createMutation.mutateAsync(opts),
    updateLimits: (newLimit) => updateLimitsMutation.mutateAsync(newLimit),
    updateSpendingWarningLimit: (newLimit) => updateSpendingWarningMutation.mutateAsync(newLimit),
    removeSpendingWarningLimit: () => removeSpendingWarningMutation.mutateAsync(),
    deposit: (amount, idempotencyKey) => depositMutation.mutateAsync({ amount, idempotencyKey }),
    withdraw: (amount, idempotencyKey) => withdrawMutation.mutateAsync({ amount, idempotencyKey }),
    fetchTransactions,
    checkBalance,
    refreshWallet,
  };
};
