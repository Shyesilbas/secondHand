import { useTranslation } from 'react-i18next';
import { memo, useState } from 'react';
import { Users } from 'lucide-react';
import { EmptyState, Modal, SkeletonList, Tabs } from '../../common/components/ui/index.js';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { followService } from '../services/followService.js';
import { ROUTES } from '../../common/constants/routes.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { formatShortDate } from '../../common/formatters.js';

const FollowListModal = memo(({ isOpen, onClose, userId, initialTab = 'followers' }) => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState(initialTab);
  const { data: followersData, isLoading: followersLoading } = useQuery({
    queryKey: QUERY_KEYS.follow.followers(String(userId)),
    queryFn: () =>
      followService.getUserFollowers(userId, {
        page: 0,
        size: 50,
      }),
    enabled: isOpen && activeTab === 'followers',
  });
  const { data: followingData, isLoading: followingLoading } = useQuery({
    queryKey: QUERY_KEYS.follow.following(String(userId)),
    queryFn: () =>
      followService.getUserFollowing(userId, {
        page: 0,
        size: 50,
      }),
    enabled: isOpen && activeTab === 'following',
  });
  const followers = followersData?.content || [];
  const following = followingData?.content || [];
  const isLoading = activeTab === 'followers' ? followersLoading : followingLoading;
  const list = activeTab === 'followers' ? followers : following;
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('connections')} size="sm">
      <Tabs
        fullWidth
        variant="segmented"
        className="mb-4"
        ariaLabel={t('connections')}
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          { key: 'followers', label: t('followers'), count: followersData?.totalElements ?? 0 },
          { key: 'following', label: t('following'), count: followingData?.totalElements ?? 0 },
        ]}
      />

      {isLoading ? (
        <SkeletonList />
      ) : list.length === 0 ? (
        <EmptyState
          icon={Users}
          title={
            activeTab === 'followers'
              ? t('followers_empty', 'Henüz takipçi yok')
              : t('following_empty', 'Takip edilen kimse yok')
          }
        />
      ) : (
        <ul className="-mx-3">
          {list.map((item) => {
            const isFollower = activeTab === 'followers';
            const personId = isFollower ? item.followerId : item.followedId;
            const first = isFollower ? item.followerName : item.followedName;
            const last = isFollower ? item.followerSurname : item.followedSurname;
            return (
              <li key={item.id}>
                <Link
                  to={ROUTES.USER_PROFILE(personId)}
                  onClick={onClose}
                  className="flex items-center gap-3 rounded-md px-3 py-3 transition-colors hover:bg-background-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-secondary-200 text-sm font-bold text-text-secondary">
                    {`${first?.[0] || ''}${last?.[0] || ''}`.toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-semibold text-text-primary">
                      {first} {last}
                    </span>
                    <span className="block text-sm tabular-nums text-text-tertiary">
                      {formatShortDate(item.createdAt)}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
});
FollowListModal.displayName = 'FollowListModal';
export default FollowListModal;
