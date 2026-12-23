package com.serhat.secondhand.offer.email;

import com.serhat.secondhand.email.application.EmailTemplate;
import com.serhat.secondhand.email.application.EmailFormats;
import com.serhat.secondhand.email.application.event.EmailEvent;
import com.serhat.secondhand.email.application.event.EmailEventPublisher;
import com.serhat.secondhand.email.application.event.model.OfferEmailData;
import com.serhat.secondhand.notification.application.NotificationEventPublisher;
import com.serhat.secondhand.notification.template.NotificationTemplateCatalog;
import com.serhat.secondhand.offer.entity.Offer;
import com.serhat.secondhand.offer.entity.OfferActor;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.EnumSet;
import java.util.Set;

@Service
@RequiredArgsConstructor
@Slf4j
public class OfferEmailNotificationService {

    /** Emails about an offer that can still be answered or paid; only these show the expiry. */
    private static final Set<EmailTemplate> OPEN_OFFER_EMAILS = EnumSet.of(
            EmailTemplate.OFFER_RECEIVED, EmailTemplate.OFFER_COUNTERED, EmailTemplate.OFFER_ACCEPTED);

    private final EmailEventPublisher emailEventPublisher;
    private final NotificationEventPublisher notificationEventPublisher;
    private final NotificationTemplateCatalog notificationTemplateCatalog;

    @Async("notificationExecutor")
    public void notifyOfferReceived(Offer offer) {
        User recipient = offer != null ? offer.getSeller() : null;
        if (recipient == null) {
            return;
        }
        sendOfferEmail(EmailTemplate.OFFER_RECEIVED, recipient, offer);

        var request = notificationTemplateCatalog.offerReceived(
                recipient.getId(), offer.getId(), offer.getListing().getId(),
                offer.getListing() != null ? offer.getListing().getTitle() : null,
                offer.getTotalPrice() != null ? offer.getTotalPrice().toPlainString() : null,
                offer.getQuantity());
        notificationEventPublisher.publishDispatch(request, "offer",
                "offer-received:" + recipient.getId() + ":" + offer.getId());
    }

    @Async("notificationExecutor")
    public void notifyCounterReceived(Offer offer) {
        User recipient = getCounterRecipient(offer);
        if (recipient == null)
            return;
        sendOfferEmail(EmailTemplate.OFFER_COUNTERED, recipient, offer);

        var request = notificationTemplateCatalog.offerCountered(
                recipient.getId(), offer.getId(), offer.getListing().getId(),
                offer.getListing() != null ? offer.getListing().getTitle() : null,
                offer.getTotalPrice() != null ? offer.getTotalPrice().toPlainString() : null,
                offer.getQuantity());
        notificationEventPublisher.publishDispatch(request, "offer",
                "offer-countered:" + recipient.getId() + ":" + offer.getId());
    }

    @Async("notificationExecutor")
    public void notifyAcceptedToCreator(Offer offer) {
        User recipient = getCreator(offer);
        if (recipient == null)
            return;
        sendOfferEmail(EmailTemplate.OFFER_ACCEPTED, recipient, offer);

        var request = notificationTemplateCatalog.offerAccepted(
                recipient.getId(), offer.getId(), offer.getListing().getId(),
                offer.getListing() != null ? offer.getListing().getTitle() : null,
                offer.getTotalPrice() != null ? offer.getTotalPrice().toPlainString() : null,
                offer.getQuantity());
        notificationEventPublisher.publishDispatch(request, "offer",
                "offer-accepted:" + recipient.getId() + ":" + offer.getId());
    }

    @Async("notificationExecutor")
    public void notifyRejectedToCreator(Offer offer) {
        User recipient = getCreator(offer);
        if (recipient == null)
            return;
        sendOfferEmail(EmailTemplate.OFFER_REJECTED, recipient, offer);

        var request = notificationTemplateCatalog.offerRejected(
                recipient.getId(), offer.getId(), offer.getListing().getId(),
                offer.getListing() != null ? offer.getListing().getTitle() : null,
                offer.getTotalPrice() != null ? offer.getTotalPrice().toPlainString() : null,
                offer.getQuantity());
        notificationEventPublisher.publishDispatch(request, "offer",
                "offer-rejected:" + recipient.getId() + ":" + offer.getId());
    }

    @Async("notificationExecutor")
    public void notifyExpiredToBoth(Offer offer) {
        if (offer == null)
            return;
        String offerAmount = offer.getTotalPrice() != null ? offer.getTotalPrice().toPlainString() : null;
        if (offer.getBuyer() != null) {
            sendOfferEmail(EmailTemplate.OFFER_EXPIRED_FOR_BUYER, offer.getBuyer(), offer);
            var buyerRequest = notificationTemplateCatalog.offerExpired(
                    offer.getBuyer().getId(), offer.getId(), offer.getListing().getId(),
                    offer.getListing() != null ? offer.getListing().getTitle() : null, true,
                    offerAmount, offer.getQuantity());
            notificationEventPublisher.publishDispatch(buyerRequest, "offer",
                    "offer-expired:" + offer.getBuyer().getId() + ":" + offer.getId() + ":buyer");
        }
        if (offer.getSeller() != null) {
            sendOfferEmail(EmailTemplate.OFFER_EXPIRED_FOR_SELLER, offer.getSeller(), offer);
            var sellerRequest = notificationTemplateCatalog.offerExpired(
                    offer.getSeller().getId(), offer.getId(), offer.getListing().getId(),
                    offer.getListing() != null ? offer.getListing().getTitle() : null, false,
                    offerAmount, offer.getQuantity());
            notificationEventPublisher.publishDispatch(sellerRequest, "offer",
                    "offer-expired:" + offer.getSeller().getId() + ":" + offer.getId() + ":seller");
        }
    }

    private void sendOfferEmail(EmailTemplate template, User recipient, Offer offer) {
        BigDecimal unitPrice = offer.getTotalPrice().divide(BigDecimal.valueOf(offer.getQuantity()), 2, RoundingMode.HALF_UP);
        emailEventPublisher.publish(EmailEvent.of(template, recipient, OfferEmailData.builder()
                .listingTitle(offer.getListing().getTitle())
                .quantity(offer.getQuantity())
                .totalPrice(EmailFormats.money(offer.getTotalPrice()))
                .unitPrice(EmailFormats.money(unitPrice))
                .expiresAt(OPEN_OFFER_EMAILS.contains(template) ? EmailFormats.dateTime(offer.getExpiresAt()) : null)
                .build()));
    }

    private User getCreator(Offer offer) {
        OfferActor actor = offer != null ? offer.getCreatedBy() : null;
        return actor == OfferActor.BUYER ? offer.getBuyer() : actor == OfferActor.SELLER ? offer.getSeller() : null;
    }

    private User getCounterRecipient(Offer offer) {
        OfferActor actor = offer != null ? offer.getCreatedBy() : null;
        return actor == OfferActor.BUYER ? offer.getSeller() : actor == OfferActor.SELLER ? offer.getBuyer() : null;
    }
}
