import { useTranslation } from 'react-i18next';
import { useComparison } from './useComparison.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { useEnums } from '../../common/hooks/useEnums.js';

/** Adds a listing to the comparison or removes it, with the label and the reason it can be unavailable. */
export const useCompareToggle = (listing) => {
  const { t } = useTranslation();
  const { addToComparison, removeFromComparison, isInComparison, category, itemCount, maxItems } = useComparison();
  const { showWarning, showInfo } = useNotification();
  const { getListingTypeLabel } = useEnums();

  const isAdded = isInComparison(listing?.id);
  const isOtherCategory = Boolean(!isAdded && category && category !== listing?.type);
  const isLimitReached = !isAdded && itemCount >= maxItems;

  const toggle = () => {
    if (isAdded) {
      removeFromComparison(listing.id);
      return;
    }

    const result = addToComparison(listing);

    if (!result.success) {
      switch (result.error) {
        case 'category_mismatch':
          showWarning(
            t('category_mismatch_title', 'Kategori Uyuşmazlığı'),
            t('category_mismatch_desc', {
              defaultValue: 'Yalnızca aynı kategorideki ürünleri karşılaştırabilirsiniz. Mevcut: {{category}}',
              category: getListingTypeLabel(result.currentCategory),
            }),
          );
          break;
        case 'limit_reached':
          showWarning(
            t('limit_reached_title', 'Limit Aşıldı'),
            t('limit_reached_desc', {
              defaultValue: 'Aynı anda en fazla {{limit}} ürün karşılaştırabilirsiniz.',
              limit: result.limit,
            }),
          );
          break;
        case 'already_added':
          showInfo(
            t('already_added_title', 'Zaten Eklendi'),
            t('already_added_desc', 'Bu ürün zaten karşılaştırma listesinde.'),
          );
          break;
        default:
          break;
      }
    }
  };

  const label = isAdded
    ? t('remove_from_comparison', 'Karşılaştırmadan çıkar')
    : isOtherCategory
      ? t('can_only_compare_category', {
          defaultValue: 'Yalnızca {{category}} ürünlerini karşılaştırabilirsiniz',
          category: getListingTypeLabel(category),
        })
      : isLimitReached
        ? t('maximum_items', { defaultValue: 'En fazla {{count}} ürün', count: maxItems })
        : t('add_to_compare', 'Karşılaştırmaya ekle');

  return { isAdded, isUnavailable: isOtherCategory || isLimitReached, label, toggle };
};
