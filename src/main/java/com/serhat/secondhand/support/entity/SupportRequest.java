package com.serhat.secondhand.support.entity;

import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.payment.entity.Payment;
import com.serhat.secondhand.user.domain.entity.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.LinkedHashSet;
import java.util.Set;
import com.serhat.secondhand.user.domain.entity.UserSanction;

/**
 * A user's help request about an order, a payment record or a sanction, with the order lines it concerns.
 * Routed to admins through an {@code admin_tasks} row of type {@code SUPPORT_REQUEST}.
 */
@Entity
@Table(name = "support_requests")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@ToString(exclude = {"user", "order", "payment", "sanction", "assignedAdmin"})
public class SupportRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "request_no", nullable = false, unique = true, length = 32)
    private String requestNo;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "subject_type", nullable = false, length = 20)
    private SupportSubjectType subjectType;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "order_id")
    private Order order;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "payment_id")
    private Payment payment;

    /** The sanction an appeal ({@code SupportSubjectType.SANCTION}) is about. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "sanction_id")
    private UserSanction sanction;

    /** Order lines the user selected; empty for payments that are not tied to an order. */
    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "support_request_items", joinColumns = @JoinColumn(name = "support_request_id"))
    @Column(name = "order_item_id", nullable = false)
    @Builder.Default
    private Set<Long> orderItemIds = new LinkedHashSet<>();

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private SupportCategory category;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String message;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private SupportRequestStatus status = SupportRequestStatus.OPEN;

    /** Admin who claimed or resolved the request. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assigned_admin_id")
    private AdminAccount assignedAdmin;

    @Column(name = "admin_response", columnDefinition = "TEXT")
    private String adminResponse;

    @Column(name = "resolved_at")
    private LocalDateTime resolvedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
