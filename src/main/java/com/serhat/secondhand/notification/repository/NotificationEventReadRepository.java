package com.serhat.secondhand.notification.repository;

import com.serhat.secondhand.notification.entity.NotificationEventRead;
import com.serhat.secondhand.notification.entity.NotificationEvent;
import com.serhat.secondhand.notification.entity.enums.NotificationType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.UUID;

@Repository
public interface NotificationEventReadRepository extends JpaRepository<NotificationEventRead, UUID> {
    boolean existsByEventIdAndUserId(UUID eventId, Long userId);

    @Query("SELECT COUNT(r) FROM NotificationEventRead r, NotificationEvent e WHERE r.eventId = e.id AND r.userId = :userId AND e.type <> :excluded")
    long countByUserIdForEventsWithTypeNot(@Param("userId") Long userId, @Param("excluded") NotificationType excluded);

    /** Adds the missing read rows in one statement; a row written by a parallel request is left as it is. */
    @Modifying
    @Query(value = """
            INSERT INTO notification_event_reads (id, event_id, user_id, read_at)
            SELECT gen_random_uuid(), e.id, :userId, :now
            FROM notification_events e
            WHERE NOT EXISTS (SELECT 1 FROM notification_event_reads r WHERE r.event_id = e.id AND r.user_id = :userId)
            ON CONFLICT (event_id, user_id) DO NOTHING
            """, nativeQuery = true)
    int markAllEventsAsRead(@Param("userId") Long userId, @Param("now") LocalDateTime now);
}
