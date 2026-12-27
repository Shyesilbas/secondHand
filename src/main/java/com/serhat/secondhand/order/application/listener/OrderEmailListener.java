package com.serhat.secondhand.order.application.listener;

import com.serhat.secondhand.user.domain.dto.AddressDto;
import com.serhat.secondhand.email.application.event.model.EmailLineItem;
import com.serhat.secondhand.email.application.event.EmailEvent;
import com.serhat.secondhand.email.application.EmailTemplate;
import com.serhat.secondhand.email.application.EmailFormats;
import com.serhat.secondhand.order.application.port.OrderCommissionPort;
import com.serhat.secondhand.email.application.event.EmailEventPublisher;
import com.serhat.secondhand.email.application.event.model.OrderConfirmationEmailData;
import com.serhat.secondhand.order.application.OrderLogService;
import com.serhat.secondhand.order.application.event.OrderCancelledEvent;
import com.serhat.secondhand.order.util.OrderBusinessConstants;
import com.serhat.secondhand.order.application.event.OrderCompletedEvent;
import com.serhat.secondhand.order.application.event.OrderCreatedEvent;
import com.serhat.secondhand.order.application.event.OrderRefundedEvent;
import com.serhat.secondhand.order.dto.OrderDto;
import com.serhat.secondhand.order.dto.OrderItemDto;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.entity.OrderItem;
import com.serhat.secondhand.order.entity.enums.DeliveryMethod;
import com.serhat.secondhand.order.mapper.OrderMapper;
import com.serhat.secondhand.order.repository.OrderRepository;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.HashSet;
import java.util.Objects;

@Component
@Slf4j
public class OrderEmailListener {

    private final EmailEventPublisher emailEventPublisher;
    private final OrderMapper orderMapper;
    private final UserService userService;
    private final OrderLogService orderLog;
    private final OrderRepository orderRepository;
    private final OrderCommissionPort orderCommissionPort;
    private final TransactionTemplate readOnlyTx;

    public OrderEmailListener(EmailEventPublisher emailEventPublisher,
            OrderMapper orderMapper,
            UserService userService,
            OrderLogService orderLog,
            OrderRepository orderRepository,
            OrderCommissionPort orderCommissionPort,
            PlatformTransactionManager transactionManager) {
        this.emailEventPublisher = emailEventPublisher;
        this.orderMapper = orderMapper;
        this.userService = userService;
        this.orderLog = orderLog;
        this.orderRepository = orderRepository;
        this.orderCommissionPort = orderCommissionPort;
        this.readOnlyTx = new TransactionTemplate(transactionManager);
        this.readOnlyTx.setReadOnly(true);
    }

    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onOrderCreated(OrderCreatedEvent event) {
        if (!event.paymentSuccessful()) {
            return;
        }
        try {
            OrderDto orderDto = readOnlyTx
                    .execute(status -> orderRepository.findByIdWithFullDetails(event.order().getId())
                            .map(orderMapper::toDto)
                            .orElseGet(() -> orderMapper.toDto(event.order())));
            if (orderDto == null) {
                return;
            }
            sendCustomerConfirmationEmail(event.buyer(), orderDto);
            sendSellerNotificationEmails(orderDto);
            orderLog.logNotificationSent("orderCreatedEmail", event.order().getOrderNumber());
        } catch (RuntimeException e) {
            orderLog.logNotificationFailed("orderCreatedEmail", event.order().getOrderNumber(), e.getMessage());
        }
    }

    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onOrderCancelled(OrderCancelledEvent event) {
        try {
            Order order = event.order();
            Order full = orderRepository.findByIdWithOrderItemsAndSellers(order.getId()).orElse(order);
            Long buyerId = full.getUser() != null ? full.getUser().getId() : null;
            User requester = event.requester();
            sendCancelledEmail(event, requester, buyerId);

            Set<Long> recipientIds = new LinkedHashSet<>();
            if (buyerId != null) {
                recipientIds.add(buyerId);
            }
            if (full.getOrderItems() != null) {
                for (OrderItem oi : full.getOrderItems()) {
                    if (oi.getSeller() != null && oi.getSeller().getId() != null) {
                        recipientIds.add(oi.getSeller().getId());
                    }
                }
            }
            recipientIds.remove(requester.getId());
            for (Long uid : recipientIds) {
                var userResult = userService.findById(uid);
                if (userResult.isError() || userResult.getData() == null) {
                    continue;
                }
                sendCancelledEmail(event, userResult.getData(), buyerId);
            }
            orderLog.logNotificationSent("orderCancelledEmail", order.getOrderNumber());
        } catch (RuntimeException e) {
            orderLog.logNotificationFailed("orderCancelledEmail", event.order().getOrderNumber(), e.getMessage());
        }
    }

    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onOrderCompleted(OrderCompletedEvent event) {
        try {
            Order order = event.order();
            emailEventPublisher.publish(EmailEvent.of(EmailTemplate.ORDER_COMPLETED, event.buyer(), Map.of(
                    "orderName", displayName(order.getName(), order.getOrderNumber()),
                    "automatic", event.isAutomatic())));
            orderLog.logNotificationSent("orderCompletedEmail", order.getOrderNumber());
        } catch (RuntimeException e) {
            orderLog.logNotificationFailed("orderCompletedEmail", event.order().getOrderNumber(), e.getMessage());
        }
    }

    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onOrderRefunded(OrderRefundedEvent event) {
        try {
            Order order = event.order();
            emailEventPublisher.publish(EmailEvent.of(EmailTemplate.ORDER_REFUNDED, event.buyer(), Map.of(
                    "orderName", displayName(order.getName(), order.getOrderNumber()))));
            orderLog.logNotificationSent("orderRefundedEmail", order.getOrderNumber());
        } catch (RuntimeException e) {
            orderLog.logNotificationFailed("orderRefundedEmail", event.order().getOrderNumber(), e.getMessage());
        }
    }

    private void sendCancelledEmail(OrderCancelledEvent event, User recipient, Long buyerId) {
        emailEventPublisher.publish(EmailEvent.of(EmailTemplate.ORDER_CANCELLED, recipient, Map.of(
                "orderName", displayName(event.order().getName(), event.order().getOrderNumber()),
                "cause", event.cause(),
                "requester", recipient.getId().equals(event.requester().getId()),
                "buyer", recipient.getId().equals(buyerId),
                "shipDeadlineHours", OrderBusinessConstants.SHIP_DEADLINE_HOURS,
                "meetupExpiryDays", OrderBusinessConstants.MEETUP_STALE_DAYS)));
    }

    private void sendCustomerConfirmationEmail(User customer, OrderDto orderDto) {
        try {
            emailEventPublisher.publish(EmailEvent.of(EmailTemplate.ORDER_CONFIRMATION, customer,
                    orderData(orderDto, orderDto.getOrderItems(), orderDto.getTotalAmount())
                            .meetupVerificationCode(orderDto.getDeliveryMethod() == DeliveryMethod.SAFE_MEETUP
                                    ? orderDto.getMeetupVerificationCode() : null)
                            .build()));
            orderLog.logNotificationSent("customerConfirmationEmail", orderDto.getOrderNumber());
        } catch (RuntimeException e) {
            orderLog.logNotificationFailed("customerConfirmationEmail", orderDto.getOrderNumber(), e.getMessage());
        }
    }

    private void sendSellerNotificationEmails(OrderDto orderDto) {
        if (orderDto.getOrderItems() == null || orderDto.getOrderItems().isEmpty()) {
            orderLog.logDataWarning("No order items found for seller email notifications in order: {}",
                    orderDto.getOrderNumber());
            return;
        }

        Map<Long, List<OrderItemDto>> itemsBySeller = orderDto.getOrderItems().stream()
                .filter(item -> item.getListing() != null && item.getListing().getSellerId() != null)
                .collect(Collectors.groupingBy(item -> item.getListing().getSellerId()));

        for (Map.Entry<Long, List<OrderItemDto>> entry : itemsBySeller.entrySet()) {
            sendSellerEmail(entry.getKey(), orderDto, entry.getValue());
        }
    }

    private void sendSellerEmail(Long sellerId, OrderDto orderDto, List<OrderItemDto> sellerItems) {
        try {
            var sellerResult = userService.findById(sellerId);
            if (sellerResult.isError() || sellerResult.getData() == null) {
                orderLog.logDataWarning("Seller not found for ID: {}", sellerId);
                return;
            }
            User seller = sellerResult.getData();
            BigDecimal total = sellerItems.stream()
                    .map(OrderItemDto::getTotalPrice)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            String currencyName = orderDto.getCurrency() != null ? orderDto.getCurrency().name() : "TRY";
            BigDecimal couponTotal = sellerItems.stream()
                    .map(OrderItemDto::getCouponDiscount)
                    .filter(Objects::nonNull)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            boolean couponUsed = couponTotal.signum() > 0;
            BigDecimal commissionTotal = BigDecimal.ZERO;
            Set<BigDecimal> commissionRates = new HashSet<>();
            for (OrderItemDto item : sellerItems) {
                BigDecimal gross = item.getTotalPrice().add(item.getCouponDiscount() != null ? item.getCouponDiscount() : BigDecimal.ZERO);
                var commission = orderCommissionPort.quote(
                        item.getListing() != null ? item.getListing().getType() : null, orderDto.getCreatedAt(), gross);
                commissionTotal = commissionTotal.add(commission.amount());
                if (commission.ratePercent() != null) {
                    commissionRates.add(commission.ratePercent().stripTrailingZeros());
                }
            }
            boolean commissionApplied = commissionTotal.signum() > 0;
            BigDecimal shippingDeduction = orderDto.getSellerShippingCharge() != null
                    ? orderDto.getSellerShippingCharge() : BigDecimal.ZERO;
            boolean shippingDeducted = shippingDeduction.signum() > 0;
            boolean showBreakdown = couponUsed || commissionApplied || shippingDeducted;
            BigDecimal payout = total.add(couponTotal).subtract(commissionTotal).subtract(shippingDeduction);
            // Seller-set price: the pre-campaign, pre-coupon line price; old rows without it fall back to paid + coupon.
            BigDecimal listingAmount = sellerItems.stream()
                    .map(i -> i.getOriginalUnitPrice() != null && i.getQuantity() != null
                            ? i.getOriginalUnitPrice().multiply(BigDecimal.valueOf(i.getQuantity()))
                            : i.getTotalPrice().add(i.getCouponDiscount() != null ? i.getCouponDiscount() : BigDecimal.ZERO))
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            var data = orderData(orderDto, sellerItems, total)
                    .couponCode(couponUsed ? orderDto.getCouponCode() : null)
                    .listingAmount(showBreakdown ? EmailFormats.money(listingAmount, currencyName) : null)
                    .couponDiscountAmount(couponUsed ? EmailFormats.money(couponTotal, currencyName) : null)
                    .paidAmount(showBreakdown ? EmailFormats.money(total, currencyName) : null)
                    .commissionAmount(commissionApplied ? EmailFormats.money(commissionTotal, currencyName) : null)
                    .commissionRate(commissionApplied && commissionRates.size() == 1
                            ? commissionRates.iterator().next().toPlainString() : null)
                    .shippingDeductionAmount(shippingDeducted ? EmailFormats.money(shippingDeduction, currencyName) : null)
                    .payoutAmount(showBreakdown ? EmailFormats.money(payout, currencyName) : null)
                    .build();

            emailEventPublisher.publish(EmailEvent.of(EmailTemplate.SALE_NOTIFICATION, seller, data));
            orderLog.logNotificationSent("sellerSaleEmail", orderDto.getOrderNumber());
        } catch (RuntimeException e) {
            orderLog.logNotificationFailed("sellerSaleEmail", orderDto.getOrderNumber(), e.getMessage());
        }
    }

    /** The fields the buyer and the seller email share. */
    private static OrderConfirmationEmailData.OrderConfirmationEmailDataBuilder orderData(
            OrderDto order, List<OrderItemDto> items, BigDecimal total) {
        String currency = order.getCurrency() != null ? order.getCurrency().name() : null;
        boolean cargo = order.getDeliveryMethod() == DeliveryMethod.CARGO;
        return OrderConfirmationEmailData.builder()
                .orderName(displayName(order.getName(), order.getOrderNumber()))
                .totalAmount(EmailFormats.money(total, currency))
                .items(items == null ? List.of() : items.stream().map(OrderEmailListener::lineItem).toList())
                .deliveryMethod(order.getDeliveryMethod())
                .meetupLocation(order.getMeetupLocation())
                .shippingAddress(cargo && order.getShippingAddress() != null ? addressLines(order.getShippingAddress()) : null)
                .orderDate(EmailFormats.dateTime(order.getCreatedAt()))
                .paymentMethod(order.getPaymentProviderName())
                .notes(order.getNotes());
    }

    private static EmailLineItem lineItem(OrderItemDto item) {
        return new EmailLineItem(
                item.getListing() != null ? item.getListing().getTitle() : null,
                item.getQuantity() != null ? item.getQuantity() : 1,
                EmailFormats.money(item.getTotalPrice(), item.getCurrency() != null ? item.getCurrency().name() : null));
    }

    private static List<String> addressLines(AddressDto address) {
        return List.of(
                address.getAddressLine(),
                address.getCity() + " " + address.getState() + " " + address.getPostalCode(),
                address.getCountry());
    }

    private static String displayName(String orderName, String orderNumber) {
        if (orderName != null && !orderName.isBlank()) {
            return orderName;
        }
        String cleanNumber = orderNumber.replace("-", "").toUpperCase(Locale.ROOT);
        return "#ORD-" + cleanNumber.substring(0, Math.min(8, cleanNumber.length()));
    }
}
