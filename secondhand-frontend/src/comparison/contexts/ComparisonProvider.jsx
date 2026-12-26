import { useState, useEffect, useCallback, useMemo } from 'react';
import logger from '../../common/utils/logger.js';
import { ComparisonContext } from './ComparisonContext.jsx';
import { cacheService } from '../../common/services/cacheService.js';
import { STORAGE_KEYS } from '../../common/constants/storageKeys.js';

const MAX_ITEMS = 4;

const loadFromStorage = () => {
  try {
    const stored = cacheService.get(STORAGE_KEYS.COMPARISON_ITEMS);
    if (stored && Array.isArray(stored) && stored.length > 0) {
      return {
        items: stored,
        category: stored[0]?.type || null,
      };
    }
  } catch (error) {
    logger.error('Failed to load comparison items from storage:', error);
  }
  return { items: [], category: null };
};

const saveToStorage = (items) => {
  try {
    cacheService.set(STORAGE_KEYS.COMPARISON_ITEMS, items);
  } catch (error) {
    logger.error('Failed to save comparison items to storage:', error);
  }
};

export const ComparisonProvider = ({ children }) => {
  const [initialStorage] = useState(loadFromStorage);
  const [items, setItems] = useState(initialStorage.items);
  const [category, setCategory] = useState(initialStorage.category);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    saveToStorage(items);
  }, [items]);

  const addToComparison = useCallback(
    (listing) => {
      if (!listing || !listing.id) return { success: false, error: 'invalid_listing' };

      const listingCategory = listing.type;

      if (category && category !== listingCategory) {
        return { success: false, error: 'category_mismatch', currentCategory: category };
      }

      if (items.some((item) => item.id === listing.id)) {
        return { success: false, error: 'already_added' };
      }

      if (items.length >= MAX_ITEMS) {
        return { success: false, error: 'limit_reached', limit: MAX_ITEMS };
      }

      const comparisonItem = {
        id: listing.id,
        title: listing.title,
        price: listing.price,
        campaignPrice: listing.campaignPrice,
        currency: listing.currency,
        imageUrl: listing.imageUrl,
        type: listing.type,
        ...listing,
      };

      setItems((prev) => [...prev, comparisonItem]);
      if (!category) {
        setCategory(listingCategory);
      }

      return { success: true };
    },
    [items, category],
  );

  const removeFromComparison = useCallback((listingId) => {
    setItems((prev) => {
      const newItems = prev.filter((item) => item.id !== listingId);
      if (newItems.length === 0) {
        setCategory(null);
      }
      return newItems;
    });
  }, []);

  const clearComparison = useCallback(() => {
    setItems([]);
    setCategory(null);
  }, []);

  const isInComparison = useCallback(
    (listingId) => {
      return items.some((item) => item.id === listingId);
    },
    [items],
  );

  const canAddToComparison = useCallback(
    (listing) => {
      if (!listing || !listing.id) return false;
      if (items.length >= MAX_ITEMS) return false;
      if (items.some((item) => item.id === listing.id)) return false;
      if (category && category !== listing.type) return false;
      return true;
    },
    [items, category],
  );

  const openModal = useCallback(() => {
    if (items.length >= 2) {
      setIsModalOpen(true);
    }
  }, [items.length]);

  const closeModal = useCallback(() => {
    setIsModalOpen(false);
  }, []);

  const value = useMemo(
    () => ({
      items,
      category,
      itemCount: items.length,
      maxItems: MAX_ITEMS,
      isModalOpen,
      addToComparison,
      removeFromComparison,
      clearComparison,
      isInComparison,
      canAddToComparison,
      openModal,
      closeModal,
    }),
    [
      items,
      category,
      isModalOpen,
      addToComparison,
      removeFromComparison,
      clearComparison,
      isInComparison,
      canAddToComparison,
      openModal,
      closeModal,
    ],
  );

  return <ComparisonContext.Provider value={value}>{children}</ComparisonContext.Provider>;
};
