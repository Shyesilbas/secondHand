package com.serhat.secondhand.order.policy;

import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.entity.enums.DeliveryMethod;
import com.serhat.secondhand.order.entity.enums.OrderStatus;
import com.serhat.secondhand.shipping.entity.enums.ShippingStatus;
import org.springframework.stereotype.Component;

/**
 * An order can be reviewed once the buyer holds the goods. Review creation ({@code ReviewValidator}) and the
 * {@code REVIEW} order action both ask here.
 */
@Component
public class OrderReviewPolicy {

    public boolean isReviewable(Order order) {
        OrderStatus status = order.getStatus();
        if (order.getDeliveryMethod() == DeliveryMethod.SAFE_MEETUP) {
            return status == OrderStatus.HANDOVER_CONFIRMED || status == OrderStatus.COMPLETED;
        }
        ShippingStatus shippingStatus = order.getShipping() != null ? order.getShipping().getStatus() : null;
        return shippingStatus != null
                && (shippingStatus == ShippingStatus.DELIVERED || status == OrderStatus.COMPLETED);
    }
}
