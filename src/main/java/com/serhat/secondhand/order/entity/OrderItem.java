package com.serhat.secondhand.order.entity;

import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.listing.domain.entity.enums.base.Currency;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;
import com.serhat.secondhand.user.domain.entity.User;
import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;
import org.hibernate.annotations.BatchSize;

@Getter @Setter
@EqualsAndHashCode(of = "id")
@ToString(exclude = {"order", "listing", "seller"})
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Entity
@BatchSize(size = 20)
// Flyway-only (partial/GIN, not expressible in JPA): idx_order_item_campaign (partial)
@Table(name = "order_items",
    indexes = {
        @Index(name = "idx_order_items_listing_id", columnList = "listing_id"),
        @Index(name = "idx_order_items_order_id", columnList = "order_id"),
        @Index(name = "idx_order_items_seller_id", columnList = "seller_id")
    })
@EntityListeners(AuditingEntityListener.class)
public class OrderItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "order_id", nullable = false, referencedColumnName = "id")
    private Order order;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "listing_id", nullable = false)
    private Listing listing;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "seller_id", nullable = false)
    private User seller;

    @Enumerated(EnumType.STRING)
    @Column(name = "listing_type")
    private ListingType listingType;

    @Column(name = "quantity", nullable = false)
    private Integer quantity;

    @Column(name = "unit_price", nullable = false, precision = 10, scale = 2)
    private BigDecimal unitPrice;

    @Column(name = "total_price", nullable = false, precision = 10, scale = 2)
    private BigDecimal totalPrice;

    // Seller campaign applied to this line at checkout; null when no campaign applied.
    @Column(name = "campaign_id")
    private UUID campaignId;

    // Campaign name at checkout time; kept so a later rename or soft delete does not change order history.
    @Column(name = "campaign_name")
    private String campaignName;

    // Unit price before the campaign and coupon (listing or accepted offer price).
    @Column(name = "original_unit_price", precision = 10, scale = 2)
    private BigDecimal originalUnitPrice;

    // Campaign discount for the whole line; zero when no campaign applied, null on pre-V51 rows.
    @Column(name = "campaign_discount", precision = 10, scale = 2)
    private BigDecimal campaignDiscount;

    // This line's share of the platform coupon. unitPrice and totalPrice are already net of it.
    @Column(name = "coupon_discount", nullable = false, precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal couponDiscount = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "currency", length = 10, nullable = false)
    @Builder.Default
    private Currency currency = Currency.TRY;

    @Column(name = "notes", length = 500)
    private String notes;

    @CreatedDate
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public void calculateTotalPrice() {
        if (this.unitPrice != null && this.quantity != null) {
            this.totalPrice = this.unitPrice.multiply(BigDecimal.valueOf(this.quantity));
        }
    }
}
