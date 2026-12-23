import { useTranslation } from "react-i18next";
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { listingService } from '../services/listingService.js';
import ListingCard from './ListingCard.jsx';
import Skeleton, { SkeletonCard } from '../../common/components/ui/Skeleton.jsx';
import { LISTING_GRID_GAP, LISTING_ROW_COLUMNS, LISTING_ROW_SIZE, listingRowItemClass } from './listingGridLayout.js';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { MINUTE_MS } from '../../common/constants/time.js';
import { logger } from '../../common/utils/logger.js';

const SimilarListings = ({
    currentListing
}) => {
    const {
        t
    } = useTranslation();
    const {
        user
    } = useAuthState();
    const containerRef = useRef(null);
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        if (isVisible || !containerRef.current) return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setIsVisible(true);
                    observer.disconnect();
                }
            },
            { rootMargin: '300px' }
        );
        observer.observe(containerRef.current);
        return () => observer.disconnect();
    }, [isVisible]);

    const {
        data,
        isLoading,
        error
    } = useQuery({
        queryKey: QUERY_KEYS.listings.similar(currentListing),
        queryFn: async () => {
            // Build filters based on the active listing
            const filters = {
                type: currentListing.type,
                listingType: currentListing.type,
                city: currentListing.city || null,
                status: 'ACTIVE',
                page: 0,
                size: 10 // Fetch slightly more to filter out current listing manually
            };
            try {
                const response = await listingService.filterListings(filters);
                const list = response?.content || [];
                // Filter out the current listing and keep one preview row
                return list.filter(item => item.id !== currentListing.id).slice(0, LISTING_ROW_SIZE);
            } catch (err) {
                logger.error('Failed to fetch similar listings', err);
                return [];
            }
        },
        enabled: !!currentListing?.id && !!currentListing?.type && isVisible,
        staleTime: 5 * MINUTE_MS
    });

    if (!isVisible) {
        return <div ref={containerRef} className="min-h-1" aria-hidden="true" />;
    }

    if (isLoading) {
        return <section ref={containerRef} className="border-t border-border-light pt-8" aria-busy="true">
            <Skeleton className="mb-4 h-6 w-40" />
            <div className={`grid ${LISTING_ROW_COLUMNS} ${LISTING_GRID_GAP}`}>
                {Array.from({ length: LISTING_ROW_SIZE }, (_, i) => <div key={i} className={listingRowItemClass(i)}><SkeletonCard /></div>)}
            </div>
        </section>;
    }
    if (error || !data || data.length === 0) return null;
    return <section ref={containerRef} className="border-t border-border-light pt-8" aria-labelledby="similar-listings-title">
        <div className="mb-4 flex items-center justify-between gap-4">
            <h2 id="similar-listings-title" className="text-lg font-semibold text-text-primary">{t("similar_listings", "Benzer İlanlar")}</h2>
        </div>

        <div className={`grid ${LISTING_ROW_COLUMNS} ${LISTING_GRID_GAP}`}>
            {data.map((listing, i) => <div key={listing.id} className={`min-w-0 ${listingRowItemClass(i)}`}><ListingCard listing={listing} showActions={false} isOwner={user?.id === listing.sellerId} currentUserId={user?.id} /></div>)}
        </div>
    </section>;
};
export default SimilarListings;