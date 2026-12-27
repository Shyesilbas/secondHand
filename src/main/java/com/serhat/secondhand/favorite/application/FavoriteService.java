package com.serhat.secondhand.favorite.application;

import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.favorite.domain.dto.FavoriteDto;
import com.serhat.secondhand.favorite.domain.dto.FavoriteStatsDto;
import com.serhat.secondhand.favorite.domain.entity.Favorite;
import com.serhat.secondhand.favorite.domain.mapper.FavoriteMapper;
import com.serhat.secondhand.favorite.domain.repository.FavoriteRepository;
import com.serhat.secondhand.favorite.util.FavoriteErrorCodes;
import com.serhat.secondhand.inventory.application.InventoryService;
import com.serhat.secondhand.listing.application.common.ListingEnrichmentService;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingDto;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.notification.application.NotificationEventPublisher;
import com.serhat.secondhand.notification.template.NotificationTemplateCatalog;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)
public class FavoriteService {

    private final FavoriteRepository favoriteRepository;
    private final ListingAccessService listingAccessService;
    private final FavoriteMapper favoriteMapper;
    private final FavoriteStatsService favoriteStatsService;
    private final ListingEnrichmentService listingEnrichmentService;
    private final InventoryService inventoryService;
    private final UserService userService;
    private final NotificationTemplateCatalog notificationTemplateCatalog;
    private final NotificationEventPublisher notificationEventPublisher;


    @Transactional
    public Result<FavoriteDto> addToFavorites(Long userId, UUID listingId) {
        log.info("Adding listing {} to favorites for userId {}", listingId, userId);
        Result<User> userResult = resolveUser(userId);
        if (userResult.isError()) {
            return userResult.propagateError();
        }
        return addToFavorites(userResult.getData(), userId, listingId);
    }

    private Result<FavoriteDto> addToFavorites(User user, Long userId, UUID listingId) {
        Listing listing = listingAccessService.findById(listingId)
                .orElse(null);

        if (listing == null) {
            return Result.error(FavoriteErrorCodes.LISTING_NOT_FOUND);
        }

        Result<Void> activeResult = listingAccessService.validateActive(listing);
        if (activeResult.isError()) {
            return activeResult.propagateError();
        }


        Favorite favorite = Favorite.builder()
                .user(user)
                .listing(listing)
                .createdAt(LocalDateTime.now())
                .build();

        if(favorite.getUser().getId().equals(listing.getSeller().getId())){
            return Result.error(FavoriteErrorCodes.OWN_LISTING);
        }

        if (favoriteRepository.existsByUserAndListingId(user, listingId)) {
            return Result.error(FavoriteErrorCodes.ALREADY_FAVORITED);
        }

        try {
            favorite = favoriteRepository.save(favorite);
        } catch (DataIntegrityViolationException e) {
            // A parallel request won uk_favorites_user_listing. The transaction can no longer commit, so throw.
            throw new BusinessException(FavoriteErrorCodes.ALREADY_FAVORITED);
        }

        try {
            Long sellerId = listing.getSeller() != null ? listing.getSeller().getId() : null;
            if (sellerId != null) {
                String actorName = (user.getName() == null ? "" : user.getName()) + " " + (user.getSurname() == null ? "" : user.getSurname());
                actorName = actorName.trim();
                var request = notificationTemplateCatalog.listingFavorited(
                        sellerId,
                        listing.getId(),
                        listing.getTitle(),
                        userId,
                        actorName
                );
                notificationEventPublisher.publishDispatch(
                        request,
                        "favorite",
                        "listing-favorited:" + sellerId + ":" + listing.getId() + ":" + userId
                );
            }
        } catch (RuntimeException e) {
            log.warn(
                    "Favorite notification publish failed. listingId={}, sellerId={}, actorUserId={}, reason={}",
                    listing.getId(),
                    listing.getSeller() != null ? listing.getSeller().getId() : null,
                    userId,
                    e.getMessage(),
                    e
            );
        }

        log.info("Successfully added listing {} to favorites for userId {}", listingId, user.getId());
        return Result.success(favoriteMapper.toDto(favorite));
    }


    @Transactional
    public Result<Void> removeFromFavorites(Long userId, UUID listingId) {
        log.info("Removing listing {} from favorites for userId {}", listingId, userId);
        Result<User> userResult = resolveUser(userId);
        if (userResult.isError()) {
            return userResult.propagateError();
        }
        return removeFromFavorites(userResult.getData(), listingId);
    }

    private Result<Void> removeFromFavorites(User user, UUID listingId) {
        int deletedRows = favoriteRepository.deleteByUserAndListingIdIfExists(user, listingId);
        if (deletedRows == 0) {
            return Result.error(FavoriteErrorCodes.NOT_FAVORITED);
        }

        log.info("Successfully removed listing {} from favorites for userId {}", listingId, user.getId());
        return Result.success();
    }


    @Transactional
    public Result<FavoriteStatsDto> toggleFavorite(Long userId, UUID listingId) {
        log.info("Toggling favorite status for listing {} and userId {}", listingId, userId);

        Result<User> userResult = resolveUser(userId);
        if (userResult.isError()) {
            return userResult.propagateError();
        }
        User user = userResult.getData();

        boolean isFavorited = favoriteRepository.existsByUserAndListingId(user, listingId);

        if (isFavorited) {
            Result<Void> removeResult = removeFromFavorites(user, listingId);
            if (removeResult.isError()) {
                return removeResult.propagateError();
            }
        } else {
            Result<FavoriteDto> addResult = addToFavorites(user, userId, listingId);
            if (addResult.isError()) {
                return addResult.propagateError();
            }
        }

        Result<FavoriteStatsDto> statsResult = getFavoriteStats(listingId, userId);
        if (statsResult.isError()) {
            return statsResult.propagateError();
        }
        return statsResult;
    }

    @Transactional(readOnly = true)
    public Result<Page<FavoriteDto>> getUserFavorites(Long userId, Pageable pageable) {
        Result<User> userResult = resolveUser(userId);
        if (userResult.isError()) return userResult.propagateError();
        User user = userResult.getData();

        Page<Favorite> favorites = favoriteRepository.findByUserWithListingAndSeller(user, pageable);
        Map<UUID, Integer> stock = inventoryService.getAvailableQuantities(
                favorites.getContent().stream().map(Favorite::getListing).toList());
        Page<FavoriteDto> favoriteDtos = favorites.map(favorite -> favoriteMapper.toDto(favorite, stock));

        List<ListingDto> listings = favoriteDtos.getContent().stream()
                .map(FavoriteDto::getListing)
                .toList();

        listingEnrichmentService.enrich(listings, userId);

        return Result.success(favoriteDtos);
    }

    @Transactional(readOnly = true)
    public Result<FavoriteStatsDto> getFavoriteStats(UUID listingId, Long userId) {
        return Result.success(favoriteStatsService.getFavoriteStats(listingId, userId));
    }

    @Transactional(readOnly = true)
    public Result<Boolean> isFavorited(Long userId, UUID listingId) {
        Result<User> userResult = resolveUser(userId);
        if (userResult.isError()) {
            return userResult.propagateError();
        }
        User user = userResult.getData();
        return Result.success(favoriteRepository.existsByUserAndListingId(user, listingId));
    }

    private Result<User> resolveUser(Long userId) {
        Result<User> userResult = userService.findById(userId);
        if (userResult.isError()) {
            return userResult.propagateError();
        }
        return Result.success(userResult.getData());
    }
}
