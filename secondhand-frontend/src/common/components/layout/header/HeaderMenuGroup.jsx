import { useTranslation } from 'react-i18next';
import HeaderMenuItem from './HeaderMenuItem.jsx';

/** Links of one topic under an optional heading. `statuses` holds waiting counts by item `key`. */
const HeaderMenuGroup = ({ titleKey, items, statuses, onClose }) => {
  const { t } = useTranslation();

  return (
    <div className="min-w-0">
      {titleKey && <p className="px-3 pb-1 pt-2 text-sm font-semibold text-text-tertiary">{t(titleKey)}</p>}
      <div className="flex flex-col gap-0.5">
        {items.map(({ key, ...item }) => (
          <HeaderMenuItem
            key={item.to}
            {...item}
            onClick={onClose}
            count={statuses?.[key]?.count}
            countLabel={statuses?.[key]?.label}
          />
        ))}
      </div>
    </div>
  );
};

export default HeaderMenuGroup;
