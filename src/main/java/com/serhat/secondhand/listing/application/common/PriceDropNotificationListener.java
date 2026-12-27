package com.serhat.secondhand.listing.application.common;

import com.serhat.secondhand.favorite.domain.repository.FavoriteRepository;
import com.serhat.secondhand.listing.domain.entity.events.PriceDroppedEvent;
import com.serhat.secondhand.user.application.UserNotificationService;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.List;

/** The only sender of price drop messages: one email and one in-app notification per user who favorited the listing. */
@Component
@RequiredArgsConstructor
@Slf4j
public class PriceDropNotificationListener {

    private final FavoriteRepository favoriteRepository;
    private final UserNotificationService userNotificationService;

    // Notify only after the publishing transaction commits; run immediately when there is no transaction.
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    @Async("notificationExecutor")
    public void handlePriceDroppedEvent(PriceDroppedEvent event) {
        List<User> users = favoriteRepository.findUsersByListingId(event.getListingId());
        log.info("Price of listing {} dropped, notifying {} users", event.getListingId(), users.size());
        for (User user : users) {
            userNotificationService.sendPriceChangeNotification(user, event.getListingTitle(),
                    event.getOldPrice().toPlainString(), event.getNewPrice().toPlainString(), event.getListingId());
        }
    }
}
