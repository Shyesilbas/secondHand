import { useTranslation } from 'react-i18next';
import { Heart } from 'lucide-react';
import IconButton from '../../common/components/ui/IconButton.jsx';
import { useToggleListLike } from '../hooks/useFavoriteLists.js';

const ListLikeButton = ({ list, ...props }) => {
  const { t } = useTranslation();
  const like = useToggleListLike();
  const isLiked = Boolean(list.isLikedByCurrentUser);
  return (
    <IconButton
      icon={Heart}
      label={isLiked ? t('list_unlike', 'Beğeniyi kaldır') : t('list_like', 'Listeyi beğen')}
      aria-pressed={isLiked}
      disabled={like.isPending}
      onClick={() => like.mutate({ listId: list.id, liked: !isLiked })}
      iconClassName={isLiked ? 'fill-current text-status-error' : ''}
      {...props}
    />
  );
};

export default ListLikeButton;
