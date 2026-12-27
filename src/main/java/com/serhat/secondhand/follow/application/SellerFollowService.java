package com.serhat.secondhand.follow.application;

import com.serhat.secondhand.email.application.event.EmailEvent;
import com.serhat.secondhand.email.application.EmailTemplate;
import com.serhat.secondhand.email.application.EmailFormats;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.email.application.event.EmailEventPublisher;
import com.serhat.secondhand.email.application.event.model.NewListingEmailData;
import com.serhat.secondhand.follow.dto.FollowStatsDto;
import com.serhat.secondhand.notification.application.NotificationEventPublisher;
import com.serhat.secondhand.notification.template.NotificationTemplateCatalog;
import com.serhat.secondhand.follow.dto.SellerFollowDto;
import com.serhat.secondhand.follow.entity.SellerFollow;
import com.serhat.secondhand.follow.mapper.SellerFollowMapper;
import com.serhat.secondhand.follow.repository.SellerFollowRepository;
import com.serhat.secondhand.follow.util.FollowErrorCodes;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.listing.domain.repository.listing.ListingRepository;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
@Transactional
public class SellerFollowService {

    private final SellerFollowRepository sellerFollowRepository;
    private final UserRepository userRepository;
    private final ListingRepository listingRepository;
    private final SellerFollowMapper sellerFollowMapper;
    private final EmailEventPublisher emailEventPublisher;
    private final NotificationEventPublisher notificationEventPublisher;
    private final NotificationTemplateCatalog notificationTemplateCatalog;

    public Result<SellerFollowDto> follow(Long currentUserId, Long userIdToFollow) {
        if (currentUserId.equals(userIdToFollow)) {
            return Result.error(FollowErrorCodes.CANNOT_FOLLOW_SELF);
        }

        User userToFollow = userRepository.findById(userIdToFollow)
                .orElse(null);

        if (userToFollow == null) {
            return Result.error(FollowErrorCodes.USER_NOT_FOUND);
        }

        User currentUser = userRepository.findById(currentUserId)
                .orElse(null);

        if (currentUser == null) {
            return Result.error(FollowErrorCodes.USER_NOT_FOUND);
        }

        if (sellerFollowRepository.existsByFollowerAndFollowed(currentUser, userToFollow)) {
            return Result.error(FollowErrorCodes.ALREADY_FOLLOWING);
        }

        var archivedFollow = sellerFollowRepository
                .findAnyByFollowerAndFollowed(currentUser.getId(), userToFollow.getId())
                .orElse(null);
        if (archivedFollow != null && archivedFollow.getDeletedAt() != null) {
            archivedFollow.setDeletedAt(null);
            archivedFollow.setNotifyOnNewListing(true);
            SellerFollow reactivated = sellerFollowRepository.save(archivedFollow);
            log.info("User {} re-followed user {} by reactivating archived relation", currentUser.getId(),
                    userIdToFollow);
            return Result.success(sellerFollowMapper.toDto(reactivated));
        }

        SellerFollow sellerFollow = SellerFollow.builder()
                .follower(currentUser)
                .followed(userToFollow)
                .notifyOnNewListing(true)
                .build();

        sellerFollow = sellerFollowRepository.save(sellerFollow);
        log.info("User {} started following user {}", currentUser.getId(), userIdToFollow);

        return Result.success(sellerFollowMapper.toDto(sellerFollow));
    }

    public Result<Void> unfollow(Long currentUserId, Long userIdToUnfollow) {
        if (!userRepository.existsById(userIdToUnfollow)) {
            return Result.error(FollowErrorCodes.USER_NOT_FOUND);
        }

        SellerFollow sellerFollow = sellerFollowRepository.findByFollowerIdAndFollowedId(currentUserId, userIdToUnfollow)
                .orElse(null);

        if (sellerFollow == null) {
            return Result.error(FollowErrorCodes.NOT_FOLLOWING);
        }

        sellerFollowRepository.markDeleted(sellerFollow.getId(), LocalDateTime.now());
        log.info("User {} unfollowed user {}", currentUserId, userIdToUnfollow);
        return Result.success();
    }

    public Result<SellerFollowDto> toggleNotifications(Long currentUserId, Long followedUserId) {
        if (!userRepository.existsById(followedUserId)) {
            return Result.error(FollowErrorCodes.USER_NOT_FOUND);
        }

        SellerFollow sellerFollow = sellerFollowRepository.findByFollowerIdAndFollowedId(currentUserId, followedUserId)
                .orElse(null);

        if (sellerFollow == null) {
            return Result.error(FollowErrorCodes.NOT_FOLLOWING);
        }

        sellerFollow.setNotifyOnNewListing(!sellerFollow.isNotifyOnNewListing());
        sellerFollow = sellerFollowRepository.save(sellerFollow);
        log.info("User {} toggled notifications for user {} to {}",
                currentUserId, followedUserId, sellerFollow.isNotifyOnNewListing());

        return Result.success(sellerFollowMapper.toDto(sellerFollow));
    }

    @Transactional(readOnly = true)
    public Page<SellerFollowDto> getFollowersOfUser(Long userId, Pageable pageable) {
        return sellerFollowRepository.findByFollowedId(userId, pageable)
                .map(sellerFollowMapper::toDto);
    }

    @Transactional(readOnly = true)
    public Page<SellerFollowDto> getFollowingOfUser(Long userId, Pageable pageable) {
        return sellerFollowRepository.findByFollowerId(userId, pageable)
                .map(sellerFollowMapper::toDto);
    }

    @Transactional(readOnly = true)
    public FollowStatsDto getFollowStats(Long userId, Long currentUserId) {
        long followersCount = sellerFollowRepository.countFollowersByUserId(userId);
        long followingCount = sellerFollowRepository.countFollowingByUserId(userId);

        boolean isFollowing = false;
        boolean notifyOnNewListing = false;

        if (currentUserId != null && !currentUserId.equals(userId)) {
            isFollowing = sellerFollowRepository.isFollowing(currentUserId, userId);

            if (isFollowing) {
                var follow = sellerFollowRepository.findByFollowerIdAndFollowedId(currentUserId, userId);
                notifyOnNewListing = follow.map(SellerFollow::isNotifyOnNewListing).orElse(false);
            }
        }

        return FollowStatsDto.builder()
                .userId(userId)
                .followersCount(followersCount)
                .followingCount(followingCount)
                .following(isFollowing)
                .notifyOnNewListing(notifyOnNewListing)
                .build();
    }

    /** Runs on the listener's thread, so it loads the listing and its seller itself. */
    public void notifyFollowersOfNewListing(UUID listingId) {
        Listing listing = listingRepository.findByIdWithSeller(listingId).orElse(null);
        if (listing == null) {
            log.warn("Listing {} is gone before its followers were notified", listingId);
            return;
        }
        User seller = listing.getSeller();
        List<SellerFollow> followers = sellerFollowRepository.findNewListingSubscribers(seller.getId());

        if (followers.isEmpty()) {
            log.debug("No followers to notify for new listing by user {}", seller.getId());
            return;
        }

        log.info("Notifying {} followers about new listing {} by user {}",
                followers.size(), listing.getId(), seller.getId());

        String sellerFullName = ((seller.getName() == null ? "" : seller.getName()) + " "
                + (seller.getSurname() == null ? "" : seller.getSurname())).trim();
        String currency = listing.getCurrency() != null ? listing.getCurrency().name() : "TRY";
        var emailData = NewListingEmailData.builder()
                .sellerName(sellerFullName)
                .listingId(listing.getId())
                .listingTitle(listing.getTitle())
                .listingPrice(EmailFormats.money(listing.getPrice(), currency))
                .listingCity(listing.getCity())
                .listingImage(listing.getImageUrl())
                .build();

        String amountText = listing.getPrice() != null ? listing.getPrice().toPlainString() : null;
        for (SellerFollow follow : followers) {
            User follower = follow.getFollower();
            // Sent separately: a mail that cannot be queued must not cost the follower the in-app notification.
            try {
                notificationEventPublisher.publishDispatch(
                        notificationTemplateCatalog.listingNewFromFollowed(follower.getId(), listing.getId(),
                                seller.getId(), listing.getTitle(), sellerFullName, amountText, currency),
                        "follow",
                        "follow-new-listing:" + follower.getId() + ":" + listing.getId() + ":" + seller.getId());
            } catch (Exception e) {
                log.error("Failed to publish new listing notification for user {}", follower.getId(), e);
            }
            try {
                emailEventPublisher.publish(EmailEvent.of(EmailTemplate.NEW_LISTING, follower, emailData, sellerFullName));
            } catch (Exception e) {
                log.error("Failed to publish new listing email for user {}", follower.getId(), e);
            }
        }
    }

}
