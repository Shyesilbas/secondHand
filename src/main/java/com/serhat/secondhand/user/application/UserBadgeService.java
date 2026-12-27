package com.serhat.secondhand.user.application;

import com.serhat.secondhand.chat.application.ChatMessageService;
import com.serhat.secondhand.email.application.EmailService;
import com.serhat.secondhand.notification.application.NotificationService;
import com.serhat.secondhand.order.application.OrderQueryService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

@Service
@RequiredArgsConstructor
public class UserBadgeService {

    private final NotificationService notificationService;
    private final EmailService emailService;
    private final ChatMessageService chatMessageService;
    private final OrderQueryService orderQueryService;

    // Not cached: counts change on every new notification, email and chat message, and the client already
    // keeps them for a short staleTime, so a server cache only showed old numbers.
    // Every open tab polls this. The counts are tiny indexed queries, so they share one connection instead of
    // taking four from the pool.
    @Transactional(readOnly = true)
    public Map<String, Object> getUserBadges(Long userId) {
        Map<String, Object> pendingOrders = orderQueryService.getPendingCompletionStatus(userId);
        return Map.of(
                "notificationCount", notificationService.getUnreadCount(userId),
                "emailUnreadCount", emailService.getUnreadCount(userId),
                "chatUnreadCount", chatMessageService.getTotalUnreadMessageCount(userId),
                "hasPendingOrders", pendingOrders.getOrDefault("hasPendingOrders", false),
                "pendingOrderCount", pendingOrders.getOrDefault("pendingCount", 0L)
        );
    }
}
