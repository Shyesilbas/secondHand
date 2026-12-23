import { BookOpen, Car, Dumbbell, Home, Shirt, Smartphone } from 'lucide-react';
import { LISTING_TYPES } from '../types/index.js';

/**
 * Name, icon and one-line description of each listing type. Kept apart from the form and filter
 * configs so the header can list categories without loading them.
 */
export const LISTING_TYPE_META = Object.freeze({
 [LISTING_TYPES.VEHICLE]: { label: 'Vehicle', icon: Car, description: 'Cars, motorcycles and commercial vehicles' },
 [LISTING_TYPES.ELECTRONICS]: { label: 'Electronics', icon: Smartphone, description: 'Mobile phones, laptops, TVs and electronic devices' },
 [LISTING_TYPES.REAL_ESTATE]: { label: 'Real Estate', icon: Home, description: 'Houses, apartments, land and real estate properties' },
 [LISTING_TYPES.CLOTHING]: { label: 'Clothing', icon: Shirt, description: 'Clothing, shoes and fashion accessories' },
 [LISTING_TYPES.BOOKS]: { label: 'Books', icon: BookOpen, description: 'Books, magazines and printed materials' },
 [LISTING_TYPES.SPORTS]: { label: 'Sports', icon: Dumbbell, description: 'Sports equipment and accessories' },
});

export const getListingTypeOptions = () =>
 Object.entries(LISTING_TYPE_META).map(([value, meta]) => ({ value, ...meta }));
