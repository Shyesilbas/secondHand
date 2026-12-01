package com.serhat.secondhand.support.application.listener;

import com.serhat.secondhand.notification.application.INotificationService;
import com.serhat.secondhand.notification.template.NotificationTemplateCatalog;
import com.serhat.secondhand.support.application.event.SupportRequestResolvedEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/** In-app (bell) notification when an admin answers a help request. */
@Component
@RequiredArgsConstructor
@Slf4j
public class SupportRequestNotificationListener {

    private final INotificationService notificationService;
    private final NotificationTemplateCatalog templates;

    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onResolved(SupportRequestResolvedEvent event) {
        try {
            var result = notificationService.createAndSend(
                    templates.supportRequestResolved(event.userId(), event.requestId(), event.requestNo()));
            if (result.isError()) {
                log.warn("Support request notification for {} failed: {}", event.requestNo(), result.getMessage());
            }
        } catch (Exception e) {
            log.error("Support request notification for {} failed", event.requestNo(), e);
        }
    }
}
