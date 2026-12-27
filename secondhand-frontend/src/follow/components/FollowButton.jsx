import { useTranslation } from 'react-i18next';
import { memo } from 'react';
import { Bell, BellOff, ChevronDown, Loader2, UserCheck, UserMinus, UserPlus } from 'lucide-react';
import { buttonClasses } from '../../common/components/ui/buttonStyles.js';
import { useFollow } from '../hooks/useFollow.js';
import { Menu, MenuItem, MenuSeparator } from '../../common/components/ui/Menu.jsx';

const FollowButton = memo(({ userId, size = 'md', variant = 'soft', showDropdown = true, className = '' }) => {
  const { t } = useTranslation();
  const {
    isFollowing,
    notifyOnNewListing,
    isToggling,
    isTogglingNotifications,
    toggleFollow,
    toggleNotifications,
    canFollow,
  } = useFollow(userId);
  if (!canFollow) return null;
  const iconSizes = {
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
    lg: 'w-5 h-5',
  };
  const hasMenu = isFollowing && showDropdown;
  const StateIcon = isToggling ? Loader2 : isFollowing ? UserCheck : UserPlus;
  // Inside the menu the trigger opens it; Radix adds the handler.
  const button = (
    <button
      type="button"
      onClick={hasMenu ? undefined : () => toggleFollow()}
      disabled={isToggling}
      className={`group ${buttonClasses(variant, size)} ${className}`}
    >
      <StateIcon className={`${iconSizes[size]} ${isToggling ? 'animate-spin' : ''}`} strokeWidth={1.5} aria-hidden />
      <span>{isFollowing ? t('follow_button_active', 'Takip ediliyor') : t('follow_button', 'Takip et')}</span>
      {hasMenu && (
        <ChevronDown
          className={`${iconSizes[size]} ml-0.5 transition-transform group-data-[state=open]:rotate-180`}
          strokeWidth={1.5}
          aria-hidden
        />
      )}
    </button>
  );
  if (!hasMenu) return button;
  return (
    <Menu trigger={button} className="min-w-52">
      <MenuItem
        icon={notifyOnNewListing ? Bell : BellOff}
        disabled={isTogglingNotifications}
        onSelect={() => toggleNotifications()}
      >
        {notifyOnNewListing ? t('follow_bell_on', 'Bildirimler açık') : t('follow_bell_off', 'Bildirimler kapalı')}
      </MenuItem>
      <MenuSeparator />
      <MenuItem icon={UserMinus} danger onSelect={() => toggleFollow()}>
        {t('unfollow')}
      </MenuItem>
    </Menu>
  );
});
FollowButton.displayName = 'FollowButton';
export default FollowButton;
