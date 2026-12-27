package com.serhat.secondhand.notification.repository;

import com.serhat.secondhand.notification.entity.Notification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.UUID;
import com.serhat.secondhand.notification.entity.enums.NotificationType;

@Repository
public interface NotificationRepository extends JpaRepository<Notification, UUID> {
    Long countByUser_IdAndIsReadFalseAndTypeNot(
            Long userId,
            NotificationType excludedType);
    
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE Notification n SET n.isRead = true, n.readAt = :now WHERE n.user.id = :userId AND n.isRead = false")
    int markAllAsRead(@Param("userId") Long userId, @Param("now") LocalDateTime now);
    
    boolean existsByIdAndUserId(UUID id, Long userId);
}

