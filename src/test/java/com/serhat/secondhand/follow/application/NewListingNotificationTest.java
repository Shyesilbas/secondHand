package com.serhat.secondhand.follow.application;

import com.serhat.secondhand.email.application.EmailTemplate;
import com.serhat.secondhand.email.application.event.EmailEvent;
import com.serhat.secondhand.email.application.event.EmailEventPublisher;
import com.serhat.secondhand.follow.entity.SellerFollow;
import com.serhat.secondhand.follow.repository.SellerFollowRepository;
import com.serhat.secondhand.listing.domain.entity.SportsListing;
import com.serhat.secondhand.listing.domain.entity.enums.base.Currency;
import com.serhat.secondhand.listing.domain.entity.events.NewListingCreatedEvent;
import com.serhat.secondhand.listing.domain.repository.listing.ListingRepository;
import com.serhat.secondhand.notification.application.NotificationEventPublisher;
import com.serhat.secondhand.notification.dto.NotificationRequest;
import com.serhat.secondhand.notification.template.NotificationTemplateCatalog;
import com.serhat.secondhand.user.domain.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class NewListingNotificationTest {

    @Mock private SellerFollowRepository sellerFollowRepository;
    @Mock private ListingRepository listingRepository;
    @Mock private EmailEventPublisher emailEventPublisher;
    @Mock private NotificationEventPublisher notificationEventPublisher;
    @Mock private NotificationTemplateCatalog notificationTemplateCatalog;
    @InjectMocks private SellerFollowService sellerFollowService;

    private final UUID listingId = UUID.randomUUID();
    private final User follower = User.builder().id(2L).name("Ayse").build();
    private NewListingNotificationListener listener;

    @BeforeEach
    void setUp() {
        listener = new NewListingNotificationListener(sellerFollowService);
    }

    @Test
    void loadsListingAndSellerByIdThenMailsAndNotifiesEachFollower() {
        NotificationRequest request = givenOneFollower();

        listener.handleNewListingCreated(new NewListingCreatedEvent(listingId));

        ArgumentCaptor<EmailEvent> email = ArgumentCaptor.forClass(EmailEvent.class);
        verify(emailEventPublisher).publish(email.capture());
        assertThat(email.getValue().template()).isEqualTo(EmailTemplate.NEW_LISTING);
        assertThat(email.getValue().recipient()).isEqualTo(follower);
        verify(notificationEventPublisher).publishDispatch(request, "follow", "follow-new-listing:2:" + listingId + ":1");
    }

    @Test
    void aFailedMailStillLeavesTheInAppNotification() {
        NotificationRequest request = givenOneFollower();
        doThrow(new IllegalStateException("Kafka is down")).when(emailEventPublisher).publish(any());

        listener.handleNewListingCreated(new NewListingCreatedEvent(listingId));

        verify(notificationEventPublisher).publishDispatch(eq(request), eq("follow"), any());
    }

    @Test
    void doesNothingWhenTheListingIsGone() {
        when(listingRepository.findByIdWithSeller(listingId)).thenReturn(Optional.empty());

        listener.handleNewListingCreated(new NewListingCreatedEvent(listingId));

        verifyNoInteractions(sellerFollowRepository, emailEventPublisher, notificationEventPublisher);
    }

    private NotificationRequest givenOneFollower() {
        User seller = User.builder().id(1L).name("Can").surname("Oz").build();
        when(listingRepository.findByIdWithSeller(listingId)).thenReturn(Optional.of(SportsListing.builder()
                .id(listingId).title("Bisiklet").price(new BigDecimal("100")).currency(Currency.TRY).seller(seller).build()));
        when(sellerFollowRepository.findNewListingSubscribers(1L))
                .thenReturn(List.of(SellerFollow.builder().follower(follower).followed(seller).build()));
        NotificationRequest request = new NotificationRequest();
        when(notificationTemplateCatalog.listingNewFromFollowed(2L, listingId, 1L, "Bisiklet", "Can Oz", "100", "TRY"))
                .thenReturn(request);
        return request;
    }
}
