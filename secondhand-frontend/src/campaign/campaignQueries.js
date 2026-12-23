import { QUERY_KEYS } from '../common/constants/queryKeys.js';

/**
 * After a campaign is created, changed or deleted: listing prices shown anywhere may have changed.
 * Detail entries are dropped (they are kept fresh for a long time and would not refetch on their own);
 * lists, the home grid, similar listings (all under the listings key) and showcases are refetched.
 */
export const refreshCampaignAffectedQueries = (queryClient) => {
  queryClient.invalidateQueries({ queryKey: QUERY_KEYS.campaigns.all });
  queryClient.removeQueries({ queryKey: QUERY_KEYS.listings.details });
  queryClient.invalidateQueries({ queryKey: QUERY_KEYS.listings.all });
  queryClient.invalidateQueries({ queryKey: QUERY_KEYS.showcases.all });
};
