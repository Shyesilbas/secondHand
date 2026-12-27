package com.serhat.secondhand.admin.mapper;

import com.serhat.secondhand.admin.dto.AdminOrderSummaryDto;
import com.serhat.secondhand.admin.dto.AdminPaymentRefDto;
import com.serhat.secondhand.admin.dto.AdminSupportRequestSummaryDto;
import com.serhat.secondhand.admin.dto.AdminTaskRefDto;
import com.serhat.secondhand.admin.dto.AdminUserRefDto;
import com.serhat.secondhand.admin.dto.AdminUserSummaryDto;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.payment.entity.Payment;
import com.serhat.secondhand.support.entity.SupportRequest;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.entity.enums.AccountStatus;

import java.time.LocalDateTime;
import com.serhat.secondhand.admin.dto.AdminSanctionDto;
import com.serhat.secondhand.user.domain.entity.UserSanction;

/** Shared entity-to-DTO mapping for admin read models, so every admin view links records the same way. */
public final class AdminViewMapper {

    private static final int MESSAGE_PREVIEW_LENGTH = 140;

    private AdminViewMapper() {
    }

    public static String fullName(User u) {
        if (u == null) {
            return null;
        }
        String name = ((u.getName() != null ? u.getName() : "") + " " + (u.getSurname() != null ? u.getSurname() : "")).trim();
        return name.isBlank() ? null : name;
    }

    /** A restriction counts only while it is in force (blocked, or a ban end in the future). */
    public static boolean restrictionActive(User u, LocalDateTime now) {
        return u.getAccountStatus() == AccountStatus.BLOCKED
                || (u.getBannedUntil() != null && u.getBannedUntil().isAfter(now));
    }

    public static AdminUserSummaryDto toUserSummary(User u) {
        boolean active = restrictionActive(u, LocalDateTime.now());
        return new AdminUserSummaryDto(
                u.getId(),
                u.getName(),
                u.getSurname(),
                u.getEmail(),
                u.getRole(),
                u.getAccountStatus(),
                u.isAccountVerified(),
                active && u.isChatRestricted(),
                active && u.isListingRestricted(),
                active ? u.getBannedUntil() : null,
                u.getWarningCount() != null ? u.getWarningCount() : 0,
                active ? u.getRestrictionReason() : null
        );
    }

    public static AdminSanctionDto toSanction(
            UserSanction s, LocalDateTime now) {
        return new AdminSanctionDto(
                s.getId(),
                s.getSanctionNo(),
                s.getUser() != null ? s.getUser().getId() : null,
                s.blockedActions(),
                s.isAccountBlock(),
                s.getSource(),
                s.getReasonCategory(),
                s.getUserMessage(),
                s.getInternalNote(),
                s.getComplaintId(),
                s.getSupportRequestId(),
                s.getOrderNumber(),
                s.getStatus(),
                s.isEffective(now),
                s.getStartsAt(),
                s.getEndsAt(),
                s.getCreatedByLabel(),
                s.getLiftedAt(),
                s.getLiftedByLabel(),
                s.getLiftReason(),
                s.getLiftUserMessage(),
                s.getUser() != null ? s.getUser().getEmail() : null,
                s.getUser() != null ? fullName(s.getUser()) : null,
                s.isSuspendListings(),
                s.getPolicyLevel(),
                s.getPolicyFollowed(),
                s.getCreatedByAdminId(),
                s.getDecidedByLabel(),
                s.getDecidedAt(),
                s.getDecisionNote());
    }

    public static AdminUserRefDto toUserRef(User u) {
        if (u == null) {
            return null;
        }
        boolean active = restrictionActive(u, LocalDateTime.now());
        return new AdminUserRefDto(
                u.getId(),
                u.getEmail(),
                fullName(u),
                u.getAccountStatus(),
                u.getWarningCount() != null ? u.getWarningCount() : 0,
                active,
                active ? u.getBannedUntil() : null);
    }

    public static AdminOrderSummaryDto toOrderSummary(Order o, long itemCount) {
        User buyer = o.getUser();
        return new AdminOrderSummaryDto(
                o.getId(),
                o.getOrderNumber(),
                buyer != null ? buyer.getId() : null,
                buyer != null ? buyer.getEmail() : null,
                fullName(buyer),
                o.getStatus(),
                o.getPaymentStatus(),
                o.getDeliveryMethod(),
                o.getTotalAmount(),
                o.getCurrency(),
                itemCount,
                o.getCreatedAt()
        );
    }

    public static AdminPaymentRefDto toPaymentRef(Payment p) {
        if (p == null) {
            return null;
        }
        return new AdminPaymentRefDto(
                p.getId(),
                p.getTransactionType(),
                p.getStatus(),
                p.isSuccess(),
                p.getAmount(),
                p.getCurrency(),
                p.getFromUser() != null ? p.getFromUser().getId() : null,
                p.getFromUser() != null ? p.getFromUser().getEmail() : null,
                p.getToUser() != null ? p.getToUser().getId() : null,
                p.getToUser() != null ? p.getToUser().getEmail() : null,
                p.getOrderItemId(),
                p.getListingNo(),
                p.getListingTitle(),
                p.getProviderName(),
                p.getProcessedAt()
        );
    }

    public static AdminSupportRequestSummaryDto toSupportSummary(SupportRequest r, AdminTaskRefDto task) {
        User user = r.getUser();
        String message = r.getMessage() != null ? r.getMessage() : "";
        return new AdminSupportRequestSummaryDto(
                r.getId(),
                r.getRequestNo(),
                r.getSubjectType(),
                user != null ? user.getId() : null,
                user != null ? user.getEmail() : null,
                fullName(user),
                r.getOrder() != null ? r.getOrder().getId() : null,
                r.getOrder() != null ? r.getOrder().getOrderNumber() : null,
                r.getPayment() != null ? r.getPayment().getId() : null,
                r.getCategory(),
                r.getStatus(),
                r.getOrderItemIds().size(),
                message.length() > MESSAGE_PREVIEW_LENGTH ? message.substring(0, MESSAGE_PREVIEW_LENGTH) + "..." : message,
                r.getCreatedAt(),
                r.getResolvedAt(),
                task
        );
    }
}
