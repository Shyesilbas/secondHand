import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { userService } from '../services/userService.js';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { MINUTE_MS } from '../../common/constants/time.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';

const useAddresses = (options = {}) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { user } = useAuthState();
  const enabled = options.enabled ?? true;

  const {
    data: addresses = [],
    isLoading: loading,
    error,
    refetch: fetchAddresses,
  } = useQuery({
    queryKey: QUERY_KEYS.addresses.byUser(user?.id),
    queryFn: userService.getAddresses,
    enabled: Boolean(user?.id) && enabled,
    staleTime: 10 * MINUTE_MS,
    gcTime: 30 * MINUTE_MS,
  });

  const addAddressMutation = useMutation({
    mutationFn: (address) => userService.addAddress(address),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.addresses.all });
    },
  });

  const updateAddressMutation = useMutation({
    mutationFn: ({ id, address }) => userService.updateAddress(id, address),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.addresses.all });
    },
  });

  const deleteAddressMutation = useMutation({
    mutationFn: (id) => userService.deleteAddress(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.addresses.all });
    },
  });

  const selectMainAddressMutation = useMutation({
    mutationFn: (id) => userService.selectMainAddress(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.addresses.all });
    },
  });

  return {
    addresses,
    loading:
      loading ||
      addAddressMutation.isPending ||
      updateAddressMutation.isPending ||
      deleteAddressMutation.isPending ||
      selectMainAddressMutation.isPending,
    error: error ? getErrorMessage(error, t('addresses_load_failed', 'Adresler yüklenemedi.')) : null,
    fetchAddresses,
    addAddress: (address) => addAddressMutation.mutateAsync(address),
    updateAddress: (id, address) => updateAddressMutation.mutateAsync({ id, address }),
    deleteAddress: (id) => deleteAddressMutation.mutateAsync(id),
    selectMainAddress: (id) => selectMainAddressMutation.mutateAsync(id),
  };
};

export default useAddresses;
