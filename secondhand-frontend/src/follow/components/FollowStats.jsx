import { useTranslation } from "react-i18next";
import { memo, useState } from 'react';
import { useFollowStats } from '../hooks/useFollow.js';
import FollowListModal from './FollowListModal.jsx';

const formatCount = (count) => {
  if (count >= 1000000) {
    return (count / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  }
  if (count >= 1000) {
    return (count / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  }
  return count ? count.toString() : '0';
};

const FollowStats = memo(({
  userId,
  className = ''
}) => {
  const { t } = useTranslation();
  const { stats, isLoading } = useFollowStats(userId);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState('followers');

  const handleFollowersClick = () => {
    setModalTab('followers');
    setIsModalOpen(true);
  };

  const handleFollowingClick = () => {
    setModalTab('following');
    setIsModalOpen(true);
  };

  if (isLoading) {
    return (
      <div className={`inline-flex items-center gap-2 animate-pulse ${className}`}>
        <div className="h-3.5 w-14 bg-background-secondary rounded" />
        <div className="h-3.5 w-14 bg-background-secondary rounded" />
      </div>
    );
  }

  return (
    <>
      <div className={`inline-flex items-center gap-2 whitespace-nowrap ${className}`}>
        <button
          type="button"
          onClick={handleFollowersClick}
          className="inline-flex min-h-8 items-center gap-1 rounded hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          <span className="font-semibold text-text-primary tabular-nums">
            {formatCount(stats?.followersCount)}
          </span>
          <span className="text-text-secondary">
            {t("followers", "takipçi")}
          </span>
        </button>
        <span className="text-text-tertiary" aria-hidden>·</span>
        <button
          type="button"
          onClick={handleFollowingClick}
          className="inline-flex min-h-8 items-center gap-1 rounded hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          <span className="font-semibold text-text-primary tabular-nums">
            {formatCount(stats?.followingCount)}
          </span>
          <span className="text-text-secondary">
            {t("following", "takip edilen")}
          </span>
        </button>
      </div>

      <FollowListModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        userId={userId}
        initialTab={modalTab}
      />
    </>
  );
});

FollowStats.displayName = 'FollowStats';
export default FollowStats;