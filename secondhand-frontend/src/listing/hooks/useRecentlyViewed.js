import { useCallback, useEffect, useState } from 'react';
import { STORAGE_KEYS } from '../../common/constants/storageKeys.js';
import { logger } from '../../common/utils/logger.js';

const MAX_RECENTLY_VIEWED = 10;
// `storage` events only reach other tabs; this one tells the other users of the hook in this tab.
const CHANGE_EVENT = 'recentlyViewedChanged';

/**
 * Helper to safely parse local storage JSON
 */
const getStoredListings = () => {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.RECENTLY_VIEWED);
    return data ? JSON.parse(data) : [];
  } catch (err) {
    logger.error('Error reading recently viewed listings from localStorage:', err);
    return [];
  }
};

// Every change starts from storage, never from a component's copy, which may be older than another one's change.
const updateStoredListings = (change) => {
  try {
    localStorage.setItem(STORAGE_KEYS.RECENTLY_VIEWED, JSON.stringify(change(getStoredListings())));
  } catch (err) {
    logger.error('Error writing recently viewed listings to localStorage:', err);
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
};

/** Listings this browser opened recently, newest first, kept in localStorage. */
export const useRecentlyViewed = () => {
  const [recentlyViewed, setRecentlyViewed] = useState(getStoredListings);

  useEffect(() => {
    const refresh = () => setRecentlyViewed(getStoredListings());
    const handleStorageChange = (e) => {
      if (e.key === STORAGE_KEYS.RECENTLY_VIEWED || e.key === null) refresh();
    };
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener(CHANGE_EVENT, refresh);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener(CHANGE_EVENT, refresh);
    };
  }, []);

  const addRecentlyViewed = useCallback((listing) => {
    if (!listing?.id) return;
    const item = {
      id: listing.id,
      title: listing.title || '',
      price: listing.price,
      currency: listing.currency || 'TRY',
      coverImage: listing.imageUrl || listing.imageUrls?.[0] || null,
    };
    updateStoredListings((items) =>
      [item, ...items.filter((other) => other.id !== item.id)].slice(0, MAX_RECENTLY_VIEWED),
    );
  }, []);

  const removeRecentlyViewed = useCallback((id) => {
    updateStoredListings((items) => items.filter((item) => item.id !== id));
  }, []);

  const clearRecentlyViewed = useCallback(() => updateStoredListings(() => []), []);

  return { recentlyViewed, addRecentlyViewed, removeRecentlyViewed, clearRecentlyViewed };
};
