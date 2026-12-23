package com.serhat.secondhand.email.application;

import com.serhat.secondhand.email.domain.entity.enums.EmailPriority;
import com.serhat.secondhand.email.domain.entity.enums.EmailType;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import lombok.experimental.Accessors;

import static com.serhat.secondhand.email.domain.entity.enums.EmailPriority.CRITICAL;
import static com.serhat.secondhand.email.domain.entity.enums.EmailPriority.HIGH;
import static com.serhat.secondhand.email.domain.entity.enums.EmailPriority.LOW;
import static com.serhat.secondhand.email.domain.entity.enums.EmailPriority.NORMAL;

/**
 * Every email the platform sends. {@code path} is the template under {@code templates/emails}; the
 * subject is {@code email.<name>.subject} in {@code templates/emails/texts.properties}. Constants that
 * share a template take their wording from the same file, under the same {@code email.<name>} prefix.
 */
@Getter
@Accessors(fluent = true)
@RequiredArgsConstructor
public enum EmailTemplate {
    VERIFICATION_CODE(EmailType.VERIFICATION_CODE, CRITICAL, "account/verification-code.html"),
    PASSWORD_RESET(EmailType.PASSWORD_RESET, CRITICAL, "account/password-reset.html"),
    WELCOME(EmailType.WELCOME, NORMAL, "account/welcome.html"),
    PHONE_UPDATED(EmailType.PHONE_UPDATE, HIGH, "account/phone-updated.html"),
    GREAT_SELLER(EmailType.GREAT_SELLER_ACHIEVEMENT, NORMAL, "account/great-seller.html"),
    MEMBERSHIP_ACTIVATED(EmailType.MEMBERSHIP_ACTIVATED, HIGH, "account/membership.html"),
    LOGIN_FAILED(EmailType.SYSTEM, HIGH, "account/security-alert.html"),
    PASSWORD_CHANGED(EmailType.SYSTEM, HIGH, "account/security-alert.html"),
    PASSWORD_CHANGE_FAILED(EmailType.SYSTEM, HIGH, "account/security-alert.html"),

    AGREEMENT_UPDATED(EmailType.AGREEMENT_UPDATED, NORMAL, "announcements/agreement-updated.html"),
    COMMISSION_ANNOUNCEMENT(EmailType.PLATFORM_ANNOUNCEMENT, NORMAL, "announcements/commission.html"),

    NEW_LISTING(EmailType.NEW_LISTING_NOTIFICATION, NORMAL, "listings/new-listing.html"),
    PRICE_CHANGED(EmailType.PRICE_CHANGE, NORMAL, "listings/price-changed.html"),

    OFFER_RECEIVED(EmailType.OFFER_RECEIVED, HIGH, "offers/offer.html"),
    OFFER_COUNTERED(EmailType.OFFER_COUNTER_RECEIVED, HIGH, "offers/offer.html"),
    OFFER_ACCEPTED(EmailType.OFFER_ACCEPTED, HIGH, "offers/offer.html"),
    OFFER_REJECTED(EmailType.OFFER_REJECTED, NORMAL, "offers/offer.html"),
    OFFER_EXPIRED_FOR_BUYER(EmailType.OFFER_EXPIRED, NORMAL, "offers/offer.html"),
    OFFER_EXPIRED_FOR_SELLER(EmailType.OFFER_EXPIRED, NORMAL, "offers/offer.html"),

    ORDER_CONFIRMATION(EmailType.ORDER_CONFIRMATION, HIGH, "orders/confirmation.html"),
    SALE_NOTIFICATION(EmailType.SALE_NOTIFICATION, HIGH, "orders/sale-notification.html"),
    ORDER_CANCELLED(EmailType.ORDER_CANCELLED, HIGH, "orders/cancelled.html"),
    ORDER_COMPLETED(EmailType.ORDER_COMPLETED, NORMAL, "orders/completed.html"),
    ORDER_REFUNDED(EmailType.ORDER_REFUNDED, HIGH, "orders/refunded.html"),

    PAYMENT_VERIFICATION(EmailType.PAYMENT_VERIFICATION, CRITICAL, "payments/verification.html"),
    PAYMENT_RECEIPT(EmailType.PAYMENT_RECEIPT, HIGH, "payments/receipt.html"),

    COMPLAINT_SUBMITTED(EmailType.COMPLAINT_SUBMITTED, LOW, "moderation/complaint-submitted.html"),
    COMPLAINT_RESOLVED(EmailType.COMPLAINT_RESOLVED, HIGH, "moderation/complaint-resolved.html"),
    COMPLAINT_DISMISSED(EmailType.COMPLAINT_DISMISSED, NORMAL, "moderation/complaint-dismissed.html"),
    MODERATION_WARNING(EmailType.MODERATION_WARNING, HIGH, "moderation/user-warning.html"),
    LISTING_SUSPENDED(EmailType.MODERATION_LISTING_SUSPENDED, HIGH, "moderation/listing-suspended.html"),
    LISTING_DEACTIVATED_BY_ADMIN(EmailType.MODERATION_LISTING_SUSPENDED, HIGH, "moderation/listing-suspended.html"),
    TEMP_BAN(EmailType.MODERATION_TEMP_BAN, HIGH, "moderation/temp-ban.html"),
    PERM_BAN(EmailType.MODERATION_PERM_BAN, HIGH, "moderation/perm-ban.html"),
    APPEAL_OUTCOME(EmailType.MODERATION_APPEAL_OUTCOME, HIGH, "moderation/appeal-outcome.html"),
    SANCTION_APPLIED(EmailType.SANCTION_APPLIED, HIGH, "moderation/sanction-applied.html"),
    ACCOUNT_BLOCKED(EmailType.SANCTION_APPLIED, HIGH, "moderation/sanction-applied.html"),
    SANCTION_UPDATED(EmailType.SANCTION_UPDATED, HIGH, "moderation/sanction-updated.html"),
    SANCTION_LIFTED(EmailType.SANCTION_LIFTED, HIGH, "moderation/sanction-lifted.html"),
    SANCTION_EXPIRED(EmailType.SANCTION_EXPIRED, HIGH, "moderation/sanction-expired.html");

    private final EmailType type;
    private final EmailPriority priority;
    private final String path;
}
