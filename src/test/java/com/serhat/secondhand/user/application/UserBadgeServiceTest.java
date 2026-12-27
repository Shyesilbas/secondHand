package com.serhat.secondhand.user.application;

import com.serhat.secondhand.chat.application.ChatMessageService;
import com.serhat.secondhand.email.application.EmailService;
import com.serhat.secondhand.notification.application.NotificationService;
import com.serhat.secondhand.order.application.OrderQueryService;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

/** Every open tab polls the badges, so one poll must not take more than one connection from the pool. */
class UserBadgeServiceTest {

    private final NotificationService notifications = mock(NotificationService.class);
    private final EmailService emails = mock(EmailService.class);
    private final ChatMessageService chat = mock(ChatMessageService.class);
    private final OrderQueryService orders = mock(OrderQueryService.class);
    private final UserBadgeService service = new UserBadgeService(notifications, emails, chat, orders);

    @Test
    void allCountsRunOnTheCallersThreadInOneTransaction() throws Exception {
        Set<Thread> threads = ConcurrentHashMap.newKeySet();
        when(notifications.getUnreadCount(7L)).thenAnswer(inv -> { threads.add(Thread.currentThread()); return 3L; });
        when(emails.getUnreadCount(7L)).thenAnswer(inv -> { threads.add(Thread.currentThread()); return 2L; });
        when(chat.getTotalUnreadMessageCount(7L)).thenAnswer(inv -> { threads.add(Thread.currentThread()); return 1L; });
        when(orders.getPendingCompletionStatus(7L)).thenAnswer(inv -> {
            threads.add(Thread.currentThread());
            return Map.of("hasPendingOrders", true, "pendingCount", 4L);
        });

        assertThat(service.getUserBadges(7L)).isEqualTo(Map.of("notificationCount", 3L, "emailUnreadCount", 2L,
                "chatUnreadCount", 1L, "hasPendingOrders", true, "pendingOrderCount", 4L));

        assertThat(threads).containsExactly(Thread.currentThread());
        assertThat(UserBadgeService.class.getMethod("getUserBadges", Long.class).getAnnotation(Transactional.class).readOnly()).isTrue();
    }
}
