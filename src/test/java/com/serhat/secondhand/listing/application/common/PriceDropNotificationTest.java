package com.serhat.secondhand.listing.application.common;

import com.serhat.secondhand.favorite.domain.repository.FavoriteRepository;
import com.serhat.secondhand.listing.domain.entity.enums.base.Currency;
import com.serhat.secondhand.listing.domain.entity.events.PriceDroppedEvent;
import com.serhat.secondhand.user.application.UserNotificationService;
import com.serhat.secondhand.user.domain.entity.User;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

/** A price drop used to reach each user twice: once from the price history and once from the event listener. */
class PriceDropNotificationTest {

    @Test
    void eachUserIsNotifiedOnceFromTheEvent() {
        FavoriteRepository favorites = mock(FavoriteRepository.class);
        UserNotificationService notifications = mock(UserNotificationService.class);
        UUID listingId = UUID.randomUUID();
        User first = User.builder().id(1L).build();
        User second = User.builder().id(2L).build();
        when(favorites.findUsersByListingId(listingId)).thenReturn(List.of(first, second));

        new PriceDropNotificationListener(favorites, notifications).handlePriceDroppedEvent(new PriceDroppedEvent(
                this, listingId, "Bisiklet", new BigDecimal("100"), new BigDecimal("80"), Currency.TRY));

        verify(notifications).sendPriceChangeNotification(first, "Bisiklet", "100", "80", listingId);
        verify(notifications).sendPriceChangeNotification(second, "Bisiklet", "100", "80", listingId);
        verifyNoMoreInteractions(notifications);
    }

    @Test
    void priceHistoryOnlyRecords() {
        assertThat(Arrays.stream(PriceHistoryService.class.getDeclaredFields()).map(field -> (Object) field.getType()))
                .doesNotContain(UserNotificationService.class);
    }
}
