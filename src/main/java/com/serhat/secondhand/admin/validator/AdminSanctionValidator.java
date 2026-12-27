package com.serhat.secondhand.admin.validator;

import com.serhat.secondhand.admin.dto.AdminSanctionRequest;
import com.serhat.secondhand.admin.util.AdminErrorCodes;
import com.serhat.secondhand.complaint.Complaint;
import com.serhat.secondhand.complaint.repository.ComplaintRepository;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.repository.OrderRepository;
import com.serhat.secondhand.support.entity.SupportRequest;
import com.serhat.secondhand.support.repository.SupportRequestRepository;
import com.serhat.secondhand.user.domain.entity.UserSanction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.Objects;
import com.serhat.secondhand.user.domain.entity.User;

/**
 * Checks an admin sanction before it is applied: it must restrict something, action restrictions need
 * a future end, and each link (complaint, help request, order) must concern the sanctioned user, so the
 * record never points at somebody else's case.
 */
@Component
@RequiredArgsConstructor
public class AdminSanctionValidator {

    private final ComplaintRepository complaintRepository;
    private final SupportRequestRepository supportRequestRepository;
    private final OrderRepository orderRepository;

    public void validateNew(Long userId, AdminSanctionRequest request, LocalDateTime now) {
        boolean hasActions = request.actions() != null && !request.actions().isEmpty();
        if (!request.accountBlock() && !hasActions) {
            throw new BusinessException(AdminErrorCodes.ADMIN_SANCTION_SCOPE_REQUIRED);
        }
        requireEnd(request.accountBlock(), request.endsAt(), now);
        if (request.complaintId() != null && !request.complaintId().isBlank()) {
            Complaint complaint = complaintRepository.findById(request.complaintId())
                    .orElseThrow(() -> new BusinessException(AdminErrorCodes.ADMIN_SANCTION_LINK_INVALID));
            boolean party = isUser(complaint.getComplainedUser(), userId) || isUser(complaint.getComplainer(), userId);
            if (!party) {
                throw new BusinessException(AdminErrorCodes.ADMIN_SANCTION_LINK_INVALID);
            }
        }
        if (request.supportRequestId() != null) {
            SupportRequest support = supportRequestRepository.findById(request.supportRequestId())
                    .orElseThrow(() -> new BusinessException(AdminErrorCodes.ADMIN_SANCTION_LINK_INVALID));
            if (!isUser(support.getUser(), userId)) {
                throw new BusinessException(AdminErrorCodes.ADMIN_SANCTION_LINK_INVALID);
            }
        }
        if (request.orderNumber() != null && !request.orderNumber().isBlank()) {
            Order order = orderRepository.findByOrderNumberWithItemsAndSellers(request.orderNumber().trim())
                    .orElseThrow(() -> new BusinessException(AdminErrorCodes.ADMIN_SANCTION_LINK_INVALID));
            boolean party = isUser(order.getUser(), userId)
                    || order.getOrderItems().stream().anyMatch(item -> isUser(item.getSeller(), userId));
            if (!party) {
                throw new BusinessException(AdminErrorCodes.ADMIN_SANCTION_LINK_INVALID);
            }
        }
    }

    public void validateChange(UserSanction sanction, LocalDateTime endsAt, LocalDateTime now) {
        requireActive(sanction);
        requireEnd(sanction.isAccountBlock(), endsAt, now);
    }

    public void requirePending(UserSanction sanction) {
        if (sanction.getStatus() != SanctionStatus.PENDING_APPROVAL) {
            throw new BusinessException(AdminErrorCodes.ADMIN_SANCTION_NOT_PENDING);
        }
    }

    public void requireActive(UserSanction sanction) {
        if (sanction.getStatus() != SanctionStatus.ACTIVE) {
            throw new BusinessException(AdminErrorCodes.ADMIN_SANCTION_NOT_ACTIVE);
        }
    }

    /** Action restrictions always end; an account block may be permanent, but a given end must be ahead. */
    private static void requireEnd(boolean accountBlock, LocalDateTime endsAt, LocalDateTime now) {
        if ((!accountBlock && endsAt == null) || (endsAt != null && !endsAt.isAfter(now))) {
            throw new BusinessException(AdminErrorCodes.ADMIN_RESTRICTION_END_REQUIRED);
        }
    }

    private static boolean isUser(User user, Long userId) {
        return user != null && Objects.equals(user.getId(), userId);
    }
}
